import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  ActionButton,
  DateField,
  Field,
  FieldLabel,
  FormHeader,
  FormSection,
  ONBOARDING_STEPS,
  OptionChips,
  StatusBanner,
  StepIndicator,
  VerifiedRow,
  formScreen,
} from '@/components/form-kit';
import { KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { Colors } from '@/constants/colors';
import {
  checkCustomerAccountExists,
  createCustomer,
  getSalutations,
  sendCustomerRegistrationEmailOTP,
  sendCustomerRegistrationSMSOTP,
  validateNIN,
  validatePhoneNo,
  type PhoneKyc,
  type Salutation,
} from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';

type Step = 'phone' | 'nin' | 'details';
const STEP_INDEX: Record<Step, number> = { phone: 0, nin: 1, details: 2 };

type Banner = { tone: 'success' | 'error' | 'info' | 'warning'; title: string; message?: string } | null;
type ImageSlot = 'front' | 'back' | 'customer';

const DEFAULT_SALUTATIONS: Salutation[] = [
  { code: 'MR', description: 'Mr.' },
  { code: 'MRS', description: 'Mrs.' },
];

/* ---------------------------- helpers ---------------------------- */

/** Reduce any input (07…, 7…, 2567…, +256 7…) to the 9-digit local number */
const toLocalPhone = (input: string) => {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('256')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 9);
};
const isValidLocalPhone = (local: string) => /^7\d{8}$/.test(local);
const displayPhone = (full: string) => full.replace(/^256(\d{3})(\d{3})(\d{3})$/, '+256 $1 $2 $3');

const normalizeNin = (input: string) => input.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 14);
const isValidNin = (nin: string) => /^[A-Z0-9]{14}$/.test(nin);

const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

const maxDob = (() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d;
})();

const convertToBase64 = async (uri: string): Promise<string> => {
  try {
    return await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
  } catch {
    try {
      const encoding = (FileSystem as any).EncodingType?.Base64 || 'base64';
      return await FileSystem.readAsStringAsync(uri, { encoding });
    } catch {
      const response = await fetch(uri);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  }
};

/* ----------------------------- screen ---------------------------- */

export default function ClientCreateScreen() {
  const agentId = useSessionStore((state) => state.agent?.id ?? '');

  const [step, setStep] = useState<Step>('phone');

  // Step 1: phone
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneBusy, setPhoneBusy] = useState<string | null>(null);
  const [phoneBanner, setPhoneBanner] = useState<Banner>(null);
  const [verifiedPhone, setVerifiedPhone] = useState<{ phone: string; name?: string; kyc?: PhoneKyc } | null>(null);
  // Phone validated by the telco, waiting for the agent to confirm the registered name
  const [phoneMatch, setPhoneMatch] = useState<{ phone: string; kyc: PhoneKyc } | null>(null);

  // Step 2: NIN
  const [ninInput, setNinInput] = useState('');
  const [ninBusy, setNinBusy] = useState(false);
  const [ninBanner, setNinBanner] = useState<Banner>(null);
  const [verifiedNin, setVerifiedNin] = useState<{ nin: string; name?: string } | null>(null);

  // Step 3: details
  const [salutation, setSalutation] = useState('');
  const [salutations, setSalutations] = useState<Salutation[]>([]);
  const [isLoadingSalutations, setIsLoadingSalutations] = useState(true);
  const [firstName, setFirstName] = useState('');
  const [otherName, setOtherName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [dateofBirth, setDateofBirth] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [images, setImages] = useState<Record<ImageSlot, string | null>>({ front: null, back: null, customer: null });
  const [pickingSlot, setPickingSlot] = useState<ImageSlot | null>(null);
  const [sourceSheetFor, setSourceSheetFor] = useState<ImageSlot | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savingLabel, setSavingLabel] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const localPhone = toLocalPhone(phoneInput);
  const nin = normalizeNin(ninInput);

  /* ---------- salutations ---------- */
  useEffect(() => {
    (async () => {
      try {
        const data = await getSalutations();
        const valid = (Array.isArray(data) ? data : []).filter(
          (s: any) => s && typeof s.code === 'string' && s.code
        ) as Salutation[];
        const list = valid.length > 0 ? valid : DEFAULT_SALUTATIONS;
        setSalutations(list);
        setSalutation((cur) => cur || list[0].code);
      } catch {
        setSalutations(DEFAULT_SALUTATIONS);
        setSalutation((cur) => cur || 'MR');
      } finally {
        setIsLoadingSalutations(false);
      }
    })();
  }, []);

  /* ---------- back navigation steps back through the wizard ---------- */
  const goBack = () => {
    if (isSaving) return;
    if (step === 'details') setStep('nin');
    else if (step === 'nin') setStep('phone');
    else router.back();
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'phone') return false;
      goBack();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isSaving]);

  /* ---------- step 1: phone ---------- */
  const handleVerifyPhone = async () => {
    if (!isValidLocalPhone(localPhone) || phoneBusy) return;
    const phone = `256${localPhone}`;
    setPhoneBanner(null);
    setPhoneMatch(null);

    try {
      setPhoneBusy('Checking for existing account…');
      const account = await checkCustomerAccountExists(phone);
      if (account.ok) {
        setPhoneBanner({
          tone: 'error',
          title: 'Customer already registered',
          message:
            account.message ||
            `An account already exists for ${displayPhone(phone)}${account.name ? ` (${account.name})` : ''}.`,
        });
        return;
      }

      setPhoneBusy('Looking up registered name…');
      const validation = await validatePhoneNo(phone);
      if (!validation.ok || !validation.kyc) {
        setPhoneBanner({
          tone: 'error',
          title: 'Phone number could not be validated',
          message: validation.message || 'Check the number with the customer and try again.',
        });
        return;
      }

      // Show the registered name and let the agent confirm it is the customer
      setPhoneMatch({ phone, kyc: validation.kyc });
    } catch (error: any) {
      setPhoneBanner({
        tone: 'error',
        title: 'Verification failed',
        message: error.message || 'Unable to verify the phone number. Check your connection and try again.',
      });
    } finally {
      setPhoneBusy(null);
    }
  };

  const confirmPhoneMatch = () => {
    if (!phoneMatch) return;
    // If the number changed, the previously verified NIN no longer applies
    if (verifiedPhone?.phone !== phoneMatch.phone) {
      setVerifiedNin(null);
      setNinBanner(null);
    }
    const { kyc } = phoneMatch;
    setVerifiedPhone({ phone: phoneMatch.phone, name: titleCase(kyc.fullName), kyc });
    // Prefill names from the telco record; the agent can still edit them
    setFirstName(titleCase(kyc.firstName));
    setOtherName(titleCase([kyc.middleName, kyc.surname].filter(Boolean).join(' ')));
    setPhoneMatch(null);
    setStep('nin');
  };

  /* ---------- step 2: NIN ---------- */
  const prefillFromNin = (ninValue: string, registeredName?: string) => {
    // Ugandan NINs start with CM (male) or CF (female)
    if (ninValue.startsWith('CF')) setGender('female');
    else if (ninValue.startsWith('CM')) setGender('male');

    if (registeredName && !firstName.trim() && !otherName.trim()) {
      const parts = titleCase(registeredName).split(/\s+/).filter(Boolean);
      if (parts.length > 0) {
        setFirstName(parts[0]);
        setOtherName(parts.slice(1).join(' '));
      }
    }
  };

  const handleVerifyNin = async () => {
    if (!isValidNin(nin) || ninBusy) return;
    setNinBanner(null);
    setNinBusy(true);
    try {
      const result = await validateNIN(nin);
      if (!result.ok) {
        setNinBanner({
          tone: 'error',
          title: 'NIN could not be validated',
          message: result.message || 'Confirm the NIN on the customer’s National ID card and try again.',
        });
        return;
      }
      setVerifiedNin({ nin, name: result.name });
      prefillFromNin(nin, result.name);
      setStep('details');
    } catch (error: any) {
      setNinBanner({
        tone: 'error',
        title: 'Verification failed',
        message: error.message || 'Unable to validate the NIN. Check your connection and try again.',
      });
    } finally {
      setNinBusy(false);
    }
  };

  const skipNin = () => {
    setVerifiedNin(null);
    setNinInput('');
    setNinBanner(null);
    setStep('details');
  };

  /* ---------- step 3: images ---------- */
  const pickImage = async (slot: ImageSlot, source: 'camera' | 'gallery') => {
    setSourceSheetFor(null);
    setPickingSlot(slot);
    try {
      if (Platform.OS !== 'web') {
        const { status } =
          source === 'camera'
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Permission Required',
            source === 'camera'
              ? 'Camera access is needed to take photos.'
              : 'Photo library access is needed to choose images.'
          );
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: slot === 'customer' ? [1, 1] : [4, 3],
        quality: 0.7,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled && result.assets?.[0]) {
        setImages((prev) => ({ ...prev, [slot]: result.assets[0].uri }));
      }
    } catch {
      Alert.alert('Error', `Failed to ${source === 'camera' ? 'take' : 'choose'} the image. Please try again.`);
    } finally {
      setPickingSlot(null);
    }
  };

  /* ---------- submit ---------- */
  const errors = {
    salutation: !salutation ? 'Select a salutation' : null,
    firstName: !firstName.trim() ? 'Enter the first name' : null,
    otherName: !otherName.trim() ? 'Enter the other name(s)' : null,
    dateofBirth: !dateofBirth ? 'Select the date of birth' : null,
    address: !address.trim() ? 'Enter the address' : null,
    city: !city.trim() ? 'Enter the city or town' : null,
    email: email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'Enter a valid email address' : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const err = (key: keyof typeof errors) => (showErrors ? errors[key] : null);

  const handleSubmit = async () => {
    if (isSaving || !agentId || !verifiedPhone) return;
    const ninValue = verifiedNin?.nin ?? '';
    if (hasErrors) {
      setShowErrors(true);
      Alert.alert('Missing details', 'Please complete the highlighted fields.');
      return;
    }

    setIsSaving(true);
    try {
      const phone = verifiedPhone.phone;
      const customerEmail = email.trim() || `${phone}@trustnet.local`;

      setSavingLabel('Preparing documents…');
      const encode = async (uri: string | null) => {
        if (!uri) return '';
        try {
          const b64 = await convertToBase64(uri);
          return b64.length <= 5_000_000 ? b64 : '';
        } catch {
          return '';
        }
      };
      const [photoB64, frontB64, backB64] = await Promise.all([
        encode(images.customer),
        encode(images.front),
        encode(images.back),
      ]);

      const documents: { document_type: string; file_name: string; content: string }[] = [];
      if (frontB64) {
        documents.push({ document_type: 'national_id_front', file_name: `ID_Front_${ninValue || phone}.jpg`, content: frontB64 });
      }
      if (backB64) {
        documents.push({ document_type: 'national_id_back', file_name: `ID_Back_${ninValue || phone}.jpg`, content: backB64 });
      }

      const customerData = {
        salutation,
        firstName: firstName.trim(),
        otherNames: otherName.trim(),
        phoneNo: phone,
        email: customerEmail,
        address: address.trim(),
        city: city.trim(),
        identificationType: 'National ID' as const,
        identificationNumber: ninValue,
        gender,
        dateofBirth,
        ...(photoB64 && { customer_photo: photoB64 }),
        ...(documents.length > 0 && { Documents: documents }),
      };

      setSavingLabel('Creating registration…');
      const registrationResult = await createCustomer(customerData, agentId);
      const registrationNo =
        registrationResult?.return_value ||
        registrationResult?.registrationNo ||
        registrationResult?.registration_number ||
        registrationResult?.registrationNumber ||
        registrationResult?.customerNo ||
        registrationResult?.id;
      if (!registrationNo) {
        throw new Error('Registration number not received. Please try again.');
      }

      setSavingLabel('Sending verification code…');
      try {
        await sendCustomerRegistrationSMSOTP(String(registrationNo));
        if (!customerEmail.endsWith('@trustnet.local')) {
          await sendCustomerRegistrationEmailOTP(String(registrationNo)).catch(() => {});
        }
      } catch {
        // Non-blocking: the OTP can be resent from the verification screen
      }

      router.push({
        pathname: '/(main)/clients/verify-phone',
        params: {
          registrationNo: String(registrationNo),
          name: `${firstName.trim()} ${otherName.trim()}`.trim(),
          phoneNumber: phone,
          email: customerEmail,
          address: address.trim(),
          nationalId: ninValue,
          idType: 'national_id',
          idFrontImage: images.front || '',
          ...(images.back && { idBackImage: images.back }),
          agentId,
        },
      });
    } catch (error: any) {
      Alert.alert('Registration Failed', error.message || 'Unable to create the registration. Please try again.');
    } finally {
      setIsSaving(false);
      setSavingLabel('');
    }
  };

  /* ----------------------------- render ---------------------------- */

  const phoneSummary = verifiedPhone ? (
    <VerifiedRow
      icon="call-outline"
      label="Phone number"
      value={displayPhone(verifiedPhone.phone)}
      detail={verifiedPhone.name ? `Registered to ${verifiedPhone.name}` : undefined}
      onChange={() => setStep('phone')}
      disabled={isSaving}
    />
  ) : null;

  return (
    <View style={formScreen.container}>
      <KeyboardAwareForm contentContainerStyle={formScreen.content}>
        <FormHeader title="Add New Client" onBack={goBack} />
        <StepIndicator steps={ONBOARDING_STEPS} current={STEP_INDEX[step]} />

        {/* ------------------------- STEP 1 ------------------------- */}
        {step === 'phone' ? (
          <>
            <FormSection
              icon="call-outline"
              title="Mobile number"
            >
              <Field
                label="Phone number"
                required
                large
                prefix="+256"
                value={localPhone}
                onChangeText={(text) => {
                  setPhoneInput(text);
                  setPhoneBanner(null);
                  setPhoneMatch(null);
                }}
                placeholder="7XX XXX XXX"
                keyboardType="phone-pad"
                maxLength={13}
                editable={!phoneBusy}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleVerifyPhone}
                error={
                  localPhone.length === 9 && !isValidLocalPhone(localPhone)
                    ? 'Ugandan mobile numbers start with 7'
                    : null
                }
                trailing={
                  isValidLocalPhone(localPhone) ? (
                    <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                  ) : null
                }
              />
            </FormSection>

            {phoneBusy ? <StatusBanner tone="info" loading title={phoneBusy} /> : null}
            {phoneBanner ? <StatusBanner {...phoneBanner} /> : null}

            {phoneMatch ? (
              <FormSection icon="person-circle-outline" title="Confirm the customer">
                <View style={styles.matchCard}>
                  <Text style={styles.matchLabel}>Registered name</Text>
                  <Text style={styles.matchName}>{titleCase(phoneMatch.kyc.fullName)}</Text>
                </View>
                <View style={styles.kycTable}>
                  {(
                    [
                      ['First name', titleCase(phoneMatch.kyc.firstName)],
                      ['Middle name', titleCase(phoneMatch.kyc.middleName)],
                      ['Surname', titleCase(phoneMatch.kyc.surname)],
                      ['Phone number', displayPhone(phoneMatch.kyc.phoneNumber)],
                      ['Phone status', phoneMatch.kyc.phoneStatus],
                      ['Lookup status', phoneMatch.kyc.status],
                    ] as const
                  ).map(([label, value], i) => (
                    <View key={label} style={[styles.kycRow, i > 0 && styles.kycRowBorder]}>
                      <Text style={styles.kycLabel}>{label}</Text>
                      <Text style={[styles.kycValue, !value && styles.kycEmpty]}>{value || '—'}</Text>
                    </View>
                  ))}
                </View>
                <ActionButton label="Yes, this is the customer" icon="checkmark" onPress={confirmPhoneMatch} />
                <ActionButton
                  label="No, use a different number"
                  variant="secondary"
                  onPress={() => {
                    setPhoneMatch(null);
                    setPhoneInput('');
                  }}
                />
              </FormSection>
            ) : (
              <ActionButton
                label="Verify phone number"
                icon="arrow-forward"
                onPress={handleVerifyPhone}
                disabled={!isValidLocalPhone(localPhone)}
                loading={!!phoneBusy}
                loadingLabel="Verifying…"
              />
            )}
          </>
        ) : null}

        {/* ------------------------- STEP 2 ------------------------- */}
        {step === 'nin' ? (
          <>
            <FormSection icon="checkmark-done-outline" title="Verified so far">
              {phoneSummary}
            </FormSection>

            <FormSection
              icon="card-outline"
              title="National ID (NIN)"
            >
              <Field
                label="NIN"
                optional
                large
                value={nin}
                onChangeText={(text) => {
                  setNinInput(text);
                  setNinBanner(null);
                }}
                placeholder="CM00000000XXXX"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={20}
                editable={!ninBusy}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleVerifyNin}
                hint={`${nin.length}/14 characters`}
                trailing={
                  isValidNin(nin) ? <Ionicons name="checkmark-circle" size={20} color={Colors.success} /> : null
                }
              />
            </FormSection>

            {ninBusy ? <StatusBanner tone="info" loading title="Validating NIN with NIRA…" /> : null}
            {ninBanner ? <StatusBanner {...ninBanner} /> : null}

            <ActionButton
              label="Verify NIN"
              icon="arrow-forward"
              onPress={handleVerifyNin}
              disabled={!isValidNin(nin)}
              loading={ninBusy}
              loadingLabel="Verifying…"
            />
            <ActionButton
              label="Continue without NIN"
              variant="ghost"
              onPress={skipNin}
              disabled={ninBusy}
            />
          </>
        ) : null}

        {/* ------------------------- STEP 3 ------------------------- */}
        {step === 'details' && verifiedPhone ? (
          <>
            <FormSection icon="shield-checkmark-outline" title="Identity">
              {phoneSummary}
              <View style={styles.divider} />
              {verifiedNin ? (
                <VerifiedRow
                  icon="card-outline"
                  label="NIN"
                  value={verifiedNin.nin}
                  detail={verifiedNin.name ? `Registered to ${verifiedNin.name}` : undefined}
                  onChange={() => setStep('nin')}
                  disabled={isSaving}
                />
              ) : (
                <VerifiedRow
                  icon="card-outline"
                  label="NIN"
                  value="Not provided"
                  verified={false}
                  changeLabel="Add"
                  onChange={() => setStep('nin')}
                  disabled={isSaving}
                />
              )}
            </FormSection>

            <FormSection icon="person-outline" title="Personal details">
              <View style={{ gap: 6 }}>
                <FieldLabel label="Salutation" required />
                <View style={[styles.pickerShell, !!err('salutation') && styles.pickerShellError]}>
                  {isLoadingSalutations ? (
                    <View style={styles.pickerLoading}>
                      <ActivityIndicator size="small" color={Colors.primary} />
                      <Text style={styles.pickerLoadingText}>Loading…</Text>
                    </View>
                  ) : (
                    <Picker
                      selectedValue={salutation}
                      onValueChange={(v) => setSalutation(String(v))}
                      enabled={!isSaving}
                      style={styles.picker}
                      dropdownIconColor={Colors.textTertiary}
                    >
                      <Picker.Item label="Select salutation" value="" color="#94A3B8" />
                      {salutations.map((s) => (
                        <Picker.Item key={s.code} label={s.description} value={s.code} />
                      ))}
                    </Picker>
                  )}
                </View>
              </View>

              <Field
                label="First name"
                required
                icon="person-outline"
                value={firstName}
                onChangeText={setFirstName}
                placeholder="e.g. John"
                autoCapitalize="words"
                editable={!isSaving}
                error={err('firstName')}
              />
              <Field
                label="Other name(s)"
                required
                icon="people-outline"
                value={otherName}
                onChangeText={setOtherName}
                placeholder="e.g. Mukasa"
                autoCapitalize="words"
                editable={!isSaving}
                error={err('otherName')}
              />
              <OptionChips
                label="Gender"
                required
                value={gender}
                onChange={setGender}
                disabled={isSaving}
                options={[
                  { value: 'male', label: 'Male', icon: 'male' },
                  { value: 'female', label: 'Female', icon: 'female' },
                ]}
              />
              <DateField
                label="Date of birth"
                required
                value={dateofBirth}
                onChange={setDateofBirth}
                disabled={isSaving}
                maximumDate={maxDob}
                minimumDate={new Date(1920, 0, 1)}
                defaultDate={new Date(1990, 0, 1)}
                error={err('dateofBirth')}
              />
            </FormSection>

            <FormSection icon="location-outline" title="Contact & address">
              <Field
                label="Email"
                optional
                icon="mail-outline"
                value={email}
                onChangeText={setEmail}
                placeholder="e.g. john@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isSaving}
                error={err('email')}
              />
              <Field
                label="Physical address"
                required
                icon="home-outline"
                value={address}
                onChangeText={setAddress}
                placeholder="e.g. Plot 12, Kira Road"
                editable={!isSaving}
                error={err('address')}
              />
              <Field
                label="City / town"
                required
                icon="business-outline"
                value={city}
                onChangeText={setCity}
                placeholder="e.g. Kampala"
                autoCapitalize="words"
                editable={!isSaving}
                error={err('city')}
              />
            </FormSection>

            <FormSection
              icon="images-outline"
              title="Photos & documents"
            >
              <View style={styles.photoRow}>
                <ImageTile
                  label="Customer photo"
                  uri={images.customer}
                  round
                  busy={pickingSlot === 'customer'}
                  disabled={isSaving}
                  onPick={() => setSourceSheetFor('customer')}
                  onRemove={() => setImages((p) => ({ ...p, customer: null }))}
                />
              </View>
              <View style={styles.idRow}>
                <ImageTile
                  label="ID front"
                  uri={images.front}
                  busy={pickingSlot === 'front'}
                  disabled={isSaving}
                  onPick={() => setSourceSheetFor('front')}
                  onRemove={() => setImages((p) => ({ ...p, front: null }))}
                />
                <ImageTile
                  label="ID back"
                  uri={images.back}
                  busy={pickingSlot === 'back'}
                  disabled={isSaving}
                  onPick={() => setSourceSheetFor('back')}
                  onRemove={() => setImages((p) => ({ ...p, back: null }))}
                />
              </View>
            </FormSection>

            <ActionButton
              label="Create client"
              icon="arrow-forward"
              onPress={handleSubmit}
              loading={isSaving}
              loadingLabel={savingLabel || 'Saving…'}
              disabled={!agentId}
            />
          </>
        ) : null}
      </KeyboardAwareForm>

      {/* Image source bottom sheet */}
      <Modal
        visible={sourceSheetFor !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSourceSheetFor(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setSourceSheetFor(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add image</Text>
            {(
              [
                { source: 'camera', icon: 'camera-outline', title: 'Take photo', sub: 'Use the camera' },
                { source: 'gallery', icon: 'images-outline', title: 'Choose from gallery', sub: 'Pick an existing photo' },
              ] as const
            ).map((opt) => (
              <Pressable
                key={opt.source}
                style={({ pressed }) => [styles.sheetOption, pressed && { opacity: 0.7 }]}
                onPress={() => sourceSheetFor && pickImage(sourceSheetFor, opt.source)}
              >
                <View style={styles.sheetOptionIcon}>
                  <Ionicons name={opt.icon} size={22} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetOptionTitle}>{opt.title}</Text>
                  <Text style={styles.sheetOptionSub}>{opt.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
              </Pressable>
            ))}
            <ActionButton label="Cancel" variant="ghost" onPress={() => setSourceSheetFor(null)} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/* ---------------------------- image tile --------------------------- */

function ImageTile({
  label,
  uri,
  round,
  busy,
  disabled,
  onPick,
  onRemove,
}: {
  label: string;
  uri: string | null;
  round?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  return (
    <View style={[styles.tileWrap, round && styles.tileWrapRound]}>
      <Pressable
        onPress={onPick}
        disabled={disabled || busy}
        style={({ pressed }) => [
          styles.tile,
          round && styles.tileRound,
          !!uri && styles.tileFilled,
          pressed && { opacity: 0.8 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={uri ? `Replace ${label}` : `Add ${label}`}
      >
        {busy ? (
          <ActivityIndicator color={Colors.primary} />
        ) : uri ? (
          <Image source={{ uri }} style={[styles.tileImage, round && styles.tileImageRound]} />
        ) : (
          <>
            <Ionicons name={round ? 'person-add-outline' : 'camera-outline'} size={24} color={Colors.primary} />
            <Text style={styles.tileAdd}>Add</Text>
          </>
        )}
      </Pressable>
      {uri && !disabled ? (
        <Pressable style={styles.tileRemove} onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove ${label}`}>
          <Ionicons name="close" size={14} color={Colors.textInverse} />
        </Pressable>
      ) : null}
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { height: 1, backgroundColor: Colors.borderLight },

  matchCard: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  matchLabel: { fontSize: 12, fontWeight: '600', color: '#047857', textTransform: 'uppercase', letterSpacing: 0.4 },
  matchName: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center' },
  kycTable: { borderRadius: 12, borderWidth: 1, borderColor: Colors.borderLight, paddingHorizontal: 14 },
  kycRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, gap: 12 },
  kycRowBorder: { borderTopWidth: 1, borderTopColor: Colors.borderLight },
  kycLabel: { fontSize: 14, color: Colors.textTertiary },
  kycValue: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: Colors.textPrimary, textAlign: 'right' },
  kycEmpty: { color: Colors.textTertiary, fontWeight: '400' },

  pickerShell: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    backgroundColor: '#FBFCFE',
    overflow: 'hidden',
    justifyContent: 'center',
    minHeight: 50,
  },
  pickerShellError: { borderColor: Colors.error },
  picker: { color: Colors.textPrimary, ...(Platform.OS === 'android' ? { height: 50 } : {}) },
  pickerLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  pickerLoadingText: { fontSize: 14, color: Colors.textSecondary },

  photoRow: { alignItems: 'center' },
  idRow: { flexDirection: 'row', gap: 12 },
  tileWrap: { flex: 1, gap: 6, alignItems: 'center' },
  tileWrapRound: { flex: 0 },
  tile: {
    alignSelf: 'stretch',
    aspectRatio: 4 / 3,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    backgroundColor: '#F8FAFD',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  tileRound: { width: 104, height: 104, aspectRatio: undefined, borderRadius: 52, alignSelf: 'center' },
  tileFilled: { borderStyle: 'solid', borderColor: Colors.primary },
  tileImage: { width: '100%', height: '100%' },
  tileImageRound: { borderRadius: 52 },
  tileAdd: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  tileLabel: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  tileRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.surface,
  },

  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: Colors.overlay },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.borderLight, marginBottom: 6 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  sheetOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E6EBF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionTitle: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  sheetOptionSub: { fontSize: 12, color: Colors.textTertiary, marginTop: 2 },
});
