import { Picker } from '@react-native-picker/picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors } from '@/constants/colors';
import { createCustomer, getSalutations, sendCustomerRegistrationEmailOTP, sendCustomerRegistrationSMSOTP, type Salutation } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';
import { useSessionStore } from '@/store/sessionStore';
import { Ionicons } from '@expo/vector-icons';

// Format phone number to 256 format (Uganda country code)
const formatPhoneNumber = (phone: string): string => {
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '256' + cleaned.substring(1);
  } else if (!cleaned.startsWith('256')) {
    cleaned = '256' + cleaned;
  }
  return cleaned;
};

// Robust base64 conversion with fallbacks (same as quisat project)
const convertToBase64 = async (uri: string): Promise<string> => {
  try {
    // Try FileSystem with string encoding first (most compatible)
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: 'base64' as any,
      });
      return base64;
    } catch (fsError) {
      // If that fails, try with EncodingType enum
      try {
        const encoding = (FileSystem as any).EncodingType?.Base64 || 'base64';
        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: encoding as any,
        });
        return base64;
      } catch (fsError2) {
        // Last resort: use fetch and convert manually
        const response = await fetch(uri);
        const blob = await response.blob();
        const reader = new FileReader();
        return new Promise((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            // Remove data URL prefix if present
            const base64String = result.includes(',') ? result.split(',')[1] : result;
            resolve(base64String);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
    }
  } catch (error) {
    throw error;
  }
};

export default function ClientCreateScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const fetchClients = useClientsStore((state) => state.fetchClients);

  const [salutation, setSalutation] = useState('');
  const [salutations, setSalutations] = useState<Salutation[]>([]);
  const [isLoadingSalutations, setIsLoadingSalutations] = useState(true);
  const [firstName, setFirstName] = useState('');
  const [otherName, setOtherName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [dateofBirth, setDateofBirth] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [idNumber, setIdNumber] = useState('');
  const [idFrontImage, setIdFrontImage] = useState<string | null>(null);
  const [idBackImage, setIdBackImage] = useState<string | null>(null);
  const [customerPhoto, setCustomerPhoto] = useState<string | null>(null);
  const [isPickingCustomerPhoto, setIsPickingCustomerPhoto] = useState(false);
  const [isPickingFrontImage, setIsPickingFrontImage] = useState(false);
  const [isPickingBackImage, setIsPickingBackImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showImageSourceModal, setShowImageSourceModal] = useState(false);
  const [pendingImageType, setPendingImageType] = useState<'front' | 'back' | 'customer' | null>(null);

  useEffect(() => {
    // Fetch salutations from API
    const fetchSalutations = async () => {
      try {
        setIsLoadingSalutations(true);
        const data = await getSalutations();
        
        if (data && Array.isArray(data) && data.length > 0) {
          const validSalutations = data.filter((s: any) => 
            s && typeof s === 'object' && s.code && typeof s.code === 'string'
          ) as Salutation[];
          
          if (validSalutations.length > 0) {
            setSalutations(validSalutations);
            if (!salutation && validSalutations[0]?.code) {
              setSalutation(validSalutations[0].code);
            }
          } else {
            const defaultSalutations: Salutation[] = [
              { code: 'MR', description: 'Mr.' },
              { code: 'MRS', description: 'Mrs.' }
            ];
            setSalutations(defaultSalutations);
            if (!salutation) {
              setSalutation('MR');
            }
          }
        } else {
          const defaultSalutations: Salutation[] = [
            { code: 'MR', description: 'Mr.' },
            { code: 'MRS', description: 'Mrs.' }
          ];
          setSalutations(defaultSalutations);
          if (!salutation) {
            setSalutation('MR');
          }
        }
      } catch (error) {
        const defaultSalutations: Salutation[] = [
          { code: 'MR', description: 'Mr.' },
          { code: 'MRS', description: 'Mrs.' }
        ];
        setSalutations(defaultSalutations);
        if (!salutation) {
          setSalutation('MR');
        }
      } finally {
        setIsLoadingSalutations(false);
      }
    };

    fetchSalutations();
  }, []);

  // Request image picker permissions
  const requestImagePermissions = async (source: 'camera' | 'gallery') => {
    if (Platform.OS === 'web') {
      return true;
    }

    if (source === 'camera') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Sorry, we need camera permissions to take photos!',
          [{ text: 'OK' }]
        );
        return false;
      }
    } else {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Sorry, we need camera roll permissions to upload ID images!',
          [{ text: 'OK' }]
        );
        return false;
      }
    }
    return true;
  };

  const pickImageFromSource = async (type: 'front' | 'back' | 'customer', source: 'camera' | 'gallery') => {
    // Set the appropriate loading state
    if (type === 'customer') {
      setIsPickingCustomerPhoto(true);
    } else if (type === 'front') {
      setIsPickingFrontImage(true);
    } else if (type === 'back') {
      setIsPickingBackImage(true);
    }

    try {
      setShowImageSourceModal(false);
      
      // Request permissions first
      const hasPermission = await requestImagePermissions(source);
      if (!hasPermission) {
        if (type === 'customer') {
          setIsPickingCustomerPhoto(false);
        } else if (type === 'front') {
          setIsPickingFrontImage(false);
        } else if (type === 'back') {
          setIsPickingBackImage(false);
        }
        return;
      }

      // Use MediaType for new API, fallback to MediaTypeOptions for older versions
      let mediaType: any = 'images';
      try {
        if ((ImagePicker as any).MediaType?.Images !== undefined) {
          mediaType = (ImagePicker as any).MediaType.Images;
        } else if (ImagePicker.MediaTypeOptions?.Images !== undefined) {
          mediaType = ImagePicker.MediaTypeOptions.Images;
        }
      } catch (e) {
        // Use default 'images' string
      }

      const options = {
        mediaTypes: mediaType,
        allowsEditing: true,
        aspect: [4, 3] as [number, number],
        quality: 0.8,
      };

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

      if (!result.canceled && result.assets && result.assets[0]) {
        const imageUri = result.assets[0].uri;
        if (type === 'front') {
          setIdFrontImage(imageUri);
        } else if (type === 'back') {
          setIdBackImage(imageUri);
        } else if (type === 'customer') {
          setCustomerPhoto(imageUri);
        }
      }
    } catch (error) {
      Alert.alert('Error', `Failed to ${source === 'camera' ? 'take' : 'pick'} image. Please try again.`);
    } finally {
      if (type === 'customer') {
        setIsPickingCustomerPhoto(false);
      } else if (type === 'front') {
        setIsPickingFrontImage(false);
      } else if (type === 'back') {
        setIsPickingBackImage(false);
      }
      setPendingImageType(null);
    }
  };

  const showImageSourceSelection = (type: 'front' | 'back' | 'customer') => {
    setPendingImageType(type);
    setShowImageSourceModal(true);
  };

  const removeImage = (type: 'front' | 'back' | 'customer') => {
    if (type === 'front') {
      setIdFrontImage(null);
    } else if (type === 'back') {
      setIdBackImage(null);
    } else if (type === 'customer') {
      setCustomerPhoto(null);
    }
  };

  const canSubmit = 
    salutation && salutation.trim() &&
    firstName.trim() && 
    otherName.trim() &&
    phoneNumber.trim() && 
    idNumber.trim() &&
    address.trim() &&
    city.trim() &&
    dateofBirth.trim();

  const handleSubmit = async () => {
    if (!canSubmit || isSaving || !agentId) {
      return;
    }

    setIsSaving(true);
    try {
      const formattedPhone = formatPhoneNumber(phoneNumber.trim());
      const customerEmail = email.trim() || `${formattedPhone.replace(/\s+/g, '')}@trustnet.local`;

      // Convert customer photo to base64 if it exists
      let customerPhotoBase64 = '';
      if (customerPhoto) {
        try {
          const base64 = await convertToBase64(customerPhoto);
          
          // Check size - if too large, skip it (photos are optional)
          if (base64.length > 5000000) {
          } else {
            customerPhotoBase64 = base64;
          }
        } catch (error) {
          // Continue without photo if there's an error
        }
      }

      // Convert ID images to Documents array format
      const documents: Array<{
        document_type: string;
        file_name: string;
        content: string;
      }> = [];

      // Add front ID image to documents
      if (idFrontImage) {
        try {
          const base64 = await convertToBase64(idFrontImage);
          if (base64.length <= 5000000) {
            documents.push({
              document_type: 'national_id_front',
              file_name: `ID_Front_${idNumber.trim()}.jpg`,
              content: base64,
            });
          } else {
          }
        } catch (error) {
        }
      }

      // Add back ID image to documents
      if (idBackImage) {
        try {
          const base64 = await convertToBase64(idBackImage);
          if (base64.length <= 5000000) {
            documents.push({
              document_type: 'national_id_back',
              file_name: `ID_Back_${idNumber.trim()}.jpg`,
              content: base64,
            });
          } else {
          }
        } catch (error) {
        }
      }

      const customerData = {
        salutation,
        firstName: firstName.trim(),
        otherNames: otherName.trim(),
        phoneNo: formattedPhone,
        email: customerEmail,
        address: address.trim(),
        city: city.trim(),
        identificationType: 'National ID' as const,
        identificationNumber: idNumber.trim(),
        gender: gender,
        dateofBirth: dateofBirth.trim() || '1990-01-01',
        ...(customerPhotoBase64 && { customer_photo: customerPhotoBase64 }),
        ...(documents.length > 0 && { Documents: documents }),
      };

      // Create customer registration
      const registrationResult = await createCustomer(customerData, agentId);
      
      const registrationNo = registrationResult?.return_value ||
                            registrationResult?.registrationNo || 
                            registrationResult?.registration_number ||
                            registrationResult?.registrationNumber ||
                            registrationResult?.customerNo ||
                            registrationResult?.id;

      if (!registrationNo) {
        throw new Error('Registration number not received. Please try again.');
      }

      // Send OTPs
      try {
        await sendCustomerRegistrationSMSOTP(String(registrationNo));
        try {
          if (customerEmail && !customerEmail.includes('@trustnet.local')) {
            await sendCustomerRegistrationEmailOTP(String(registrationNo));
          }
        } catch (emailOtpError) {
          // Non-blocking
        }
      } catch (otpError) {
        // Non-blocking
      }

      // Combine firstName and otherName for display name
      const fullName = `${firstName.trim()} ${otherName.trim()}`.trim();

      // Navigate to verification screen
      router.push({
        pathname: '/(main)/clients/verify-phone',
        params: {
          registrationNo: String(registrationNo),
          name: fullName,
          phoneNumber: formattedPhone,
          email: customerEmail,
          address: address.trim(),
          nationalId: idNumber.trim(),
          idType: 'national_id',
          idFrontImage: idFrontImage || '',
          ...(idBackImage && { idBackImage }),
          agentId,
        },
      });
      setIsSaving(false);
    } catch (error: any) {
      Alert.alert(
        'Registration Failed',
        error.message || 'Unable to create registration. Please try again.'
      );
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.select({ ios: 'padding', android: undefined })}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={Colors.primary} />
          </Pressable>
          <Text style={styles.title}>Add New Client</Text>
          <Text style={styles.subtitle}>Enter basic client information</Text>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Salutation *</Text>
          {isLoadingSalutations ? (
            <View style={[styles.pickerWrapper, { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 }]}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingText}>Loading...</Text>
            </View>
          ) : (
            <View style={styles.pickerWrapper}>
              <Picker
                selectedValue={salutation}
                onValueChange={(value) => setSalutation(value)}
                style={styles.picker}
                enabled={!isSaving}
              >
                <Picker.Item label="Select salutation" value="" />
                {salutations.map((sal) => (
                  <Picker.Item key={sal.code} label={sal.description} value={sal.code} />
                ))}
              </Picker>
            </View>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>First Name *</Text>
          <TextInput
            value={firstName}
            onChangeText={setFirstName}
            placeholder="Enter first name"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Other Name *</Text>
          <TextInput
            value={otherName}
            onChangeText={setOtherName}
            placeholder="Enter other name(s)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            value={phoneNumber}
            onChangeText={(text) => setPhoneNumber(text)}
            placeholder="e.g. 0700123456"
            placeholderTextColor="#94A3B8"
            keyboardType="phone-pad"
            style={styles.input}
            editable={!isSaving}
          />
          <Text style={styles.helperText}>Will be formatted as 256XXXXXXXXX</Text>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Email (optional)</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="e.g. john@example.com"
            placeholderTextColor="#94A3B8"
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Address *</Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="Enter address"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>City *</Text>
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="e.g. Kampala"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Date of Birth *</Text>
          <TextInput
            value={dateofBirth}
            onChangeText={setDateofBirth}
            placeholder="YYYY-MM-DD (e.g. 1990-01-15)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSaving}
          />
          <Text style={styles.helperText}>Enter date in YYYY-MM-DD format</Text>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Gender *</Text>
          <View style={styles.genderContainer}>
            <Pressable
              style={[
                styles.genderButton,
                gender === 'male' && styles.genderButtonActive,
              ]}
              onPress={() => setGender('male')}
              disabled={isSaving}
            >
              <Text
                style={[
                  styles.genderButtonText,
                  gender === 'male' && styles.genderButtonTextActive,
                ]}
              >
                Male
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.genderButton,
                gender === 'female' && styles.genderButtonActive,
              ]}
              onPress={() => setGender('female')}
              disabled={isSaving}
            >
              <Text
                style={[
                  styles.genderButtonText,
                  gender === 'female' && styles.genderButtonTextActive,
                ]}
              >
                Female
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>National ID Number *</Text>
          <TextInput
            value={idNumber}
            onChangeText={setIdNumber}
            placeholder="Enter national ID number"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Customer Photo (Optional)</Text>
          <Text style={styles.helperText}>Upload a photo of the customer</Text>
          {customerPhoto ? (
            <View style={styles.customerPhotoContainer}>
              <Image source={{ uri: customerPhoto }} style={styles.customerPhotoPreview} />
              <Pressable
                style={styles.removeImageButton}
                onPress={() => removeImage('customer')}
                disabled={isSaving || isPickingCustomerPhoto}
              >
                <Ionicons name="close-circle" size={24} color={Colors.error} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={[styles.imageUploadButton, (isSaving || isPickingCustomerPhoto) && styles.imageUploadButtonDisabled]}
              onPress={() => showImageSourceSelection('customer')}
              disabled={isSaving || isPickingCustomerPhoto}
            >
              {isPickingCustomerPhoto ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <>
                  <Ionicons name="person-outline" size={24} color={Colors.primary} />
                  <Text style={styles.imageUploadButtonText}>Upload Customer Photo</Text>
                </>
              )}
            </Pressable>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>ID Images (Optional)</Text>
          <Text style={styles.helperText}>Upload front and back of National ID</Text>
          
          <View style={styles.imageUploadContainer}>
            {/* Front ID Image */}
            <View style={styles.imageUploadItem}>
              <Text style={styles.imageUploadLabel}>Front of ID</Text>
              {idFrontImage ? (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: idFrontImage }} style={styles.imagePreview} />
                  <Pressable
                    style={styles.removeImageButton}
                    onPress={() => removeImage('front')}
                    disabled={isSaving || isPickingFrontImage}
                  >
                    <Ionicons name="close-circle" size={24} color={Colors.error} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  style={[styles.imageUploadButton, (isSaving || isPickingFrontImage) && styles.imageUploadButtonDisabled]}
                  onPress={() => showImageSourceSelection('front')}
                  disabled={isSaving || isPickingFrontImage}
                >
                  {isPickingFrontImage ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={24} color={Colors.primary} />
                      <Text style={styles.imageUploadButtonText}>Upload Front</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>

            {/* Back ID Image */}
            <View style={styles.imageUploadItem}>
              <Text style={styles.imageUploadLabel}>Back of ID</Text>
              {idBackImage ? (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: idBackImage }} style={styles.imagePreview} />
                  <Pressable
                    style={styles.removeImageButton}
                    onPress={() => removeImage('back')}
                    disabled={isSaving || isPickingBackImage}
                  >
                    <Ionicons name="close-circle" size={24} color={Colors.error} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  style={[styles.imageUploadButton, (isSaving || isPickingBackImage) && styles.imageUploadButtonDisabled]}
                  onPress={() => showImageSourceSelection('back')}
                  disabled={isSaving || isPickingBackImage}
                >
                  {isPickingBackImage ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={24} color={Colors.primary} />
                      <Text style={styles.imageUploadButtonText}>Upload Back</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          </View>
        </View>

        <Pressable
          onPress={handleSubmit}
          disabled={!canSubmit || isSaving}
          style={({ pressed }) => [
            styles.submitButton,
            (!canSubmit || isSaving) && styles.submitButtonDisabled,
            pressed && canSubmit && styles.submitButtonPressed,
          ]}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>Create Client</Text>
          )}
        </Pressable>

        {/* Extra spacing at bottom for better scrolling */}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Image Source Selection Modal */}
      <Modal
        visible={showImageSourceModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowImageSourceModal(false);
          setPendingImageType(null);
        }}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            setShowImageSourceModal(false);
            setPendingImageType(null);
          }}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Image Source</Text>
            <Text style={styles.modalSubtitle}>Choose how you want to add the image</Text>
            
            <View style={styles.modalOptions}>
              <Pressable
                style={styles.modalOption}
                onPress={() => {
                  if (pendingImageType) {
                    pickImageFromSource(pendingImageType, 'camera');
                  }
                }}
              >
                <View style={styles.modalOptionIcon}>
                  <Ionicons name="camera" size={32} color={Colors.primary} />
                </View>
                <Text style={styles.modalOptionText}>Take Photo</Text>
                <Text style={styles.modalOptionSubtext}>Use camera to capture image</Text>
              </Pressable>

              <Pressable
                style={styles.modalOption}
                onPress={() => {
                  if (pendingImageType) {
                    pickImageFromSource(pendingImageType, 'gallery');
                  }
                }}
              >
                <View style={styles.modalOptionIcon}>
                  <Ionicons name="images" size={32} color={Colors.primary} />
                </View>
                <Text style={styles.modalOptionText}>Choose from Gallery</Text>
                <Text style={styles.modalOptionSubtext}>Select from your photos</Text>
              </Pressable>
            </View>

            <Pressable
              style={styles.modalCancelButton}
              onPress={() => {
                setShowImageSourceModal(false);
                setPendingImageType(null);
              }}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingBottom: 100,
  },
  header: {
    marginBottom: 24,
  },
  backButton: {
    marginBottom: 16,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0A2351',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#4A5568',
  },
  formGroup: {
    marginBottom: 20,
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A5568',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
    color: Colors.textPrimary,
  },
  helperText: {
    fontSize: 12,
    color: '#718096',
    marginTop: 4,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  picker: {
    height: 50,
    color: Colors.textPrimary,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginLeft: 8,
  },
  submitButton: {
    marginTop: 8,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#0A2351',
  },
  submitButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  submitButtonPressed: {
    opacity: 0.85,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  genderButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderButtonActive: {
    backgroundColor: '#0A2351',
    borderColor: '#0A2351',
  },
  genderButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A5568',
  },
  genderButtonTextActive: {
    color: '#FFFFFF',
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  datePickerButtonPressed: {
    opacity: 0.7,
  },
  datePickerButtonDisabled: {
    opacity: 0.5,
    backgroundColor: '#F7FAFC',
  },
  datePickerText: {
    flex: 1,
    fontSize: 16,
    color: '#0A2351',
  },
  datePickerPlaceholder: {
    color: '#94A3B8',
  },
  datePickerModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  datePickerModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  datePickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  datePickerCancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  datePickerCancelText: {
    fontSize: 16,
    color: '#4A5568',
    fontWeight: '500',
  },
  datePickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0A2351',
  },
  datePickerDoneButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  datePickerDoneText: {
    fontSize: 16,
    color: '#0A2351',
    fontWeight: '600',
  },
  datePicker: {
    width: '100%',
    height: 200,
  },
  imageUploadContainer: {
    gap: 16,
  },
  imageUploadItem: {
    gap: 8,
  },
  imageUploadLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4A5568',
  },
  imageUploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#CBD5E0',
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 20,
    paddingHorizontal: 16,
    backgroundColor: '#F7FAFC',
  },
  imageUploadButtonDisabled: {
    opacity: 0.5,
  },
  imageUploadButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  imagePreviewContainer: {
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E0',
  },
  imagePreview: {
    width: '100%',
    maxWidth: 400,
    height: 200,
    resizeMode: 'cover',
  },
  customerPhotoContainer: {
    position: 'relative',
    alignSelf: 'center',
    marginVertical: 8,
  },
  customerPhotoPreview: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.surface,
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  removeImageButton: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 12,
    padding: 2,
    borderWidth: 2,
    borderColor: Colors.error,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 24,
    paddingBottom: 32,
    paddingHorizontal: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0A2351',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#718096',
    marginBottom: 24,
    textAlign: 'center',
  },
  modalOptions: {
    gap: 16,
    marginBottom: 20,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E0',
    backgroundColor: '#FFFFFF',
    gap: 16,
  },
  modalOptionIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F0F4F8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOptionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#0A2351',
    marginBottom: 4,
  },
  modalOptionSubtext: {
    fontSize: 12,
    color: '#718096',
  },
  modalCancelButton: {
    marginTop: 8,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#F7FAFC',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4A5568',
  },
});
