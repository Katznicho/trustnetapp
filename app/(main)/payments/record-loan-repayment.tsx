import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { CollectionMethodPicker, type CollectionMethod } from '@/components/collection-method-picker';
import { useCashCollection } from '@/store/agentSettingsStore';
import { FormTextInput, KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { Colors } from '@/constants/colors';
import { registerLoanRepayment, sendLoanRepaymentStkPush } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency, formatUgandaPhone } from '@/utils/format';
import { confirmMoMoProvider, networkLabel } from '@/utils/mobile-network';
import { NetworkHint, useAutoSelectNetwork } from '@/components/network-hint';

export default function RecordLoanRepaymentScreen() {
  const params = useLocalSearchParams<{
    loanNo?: string;
    customerName?: string;
    loanProduct?: string;
    loanAmount?: string;
    Interest?: string;
    balance?: string;
    endDate?: string;
    loanProductCode?: string;
    phoneNo?: string;
    customerNo?: string;
  }>();
  const navigation = useNavigation();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const clients = useClientsStore((state) => state.clients);

  const [loanNo, setLoanNo] = useState(params.loanNo || '');
  const [amount, setAmount] = useState('');
  const [collectionMethod, setCollectionMethod] = useState<CollectionMethod>('cash');
  const { cashEnabled } = useCashCollection('loanCollection');

  // Cash collection is switched off for this agent: fall back to mobile money
  useEffect(() => {
    if (!cashEnabled && collectionMethod === 'cash') setCollectionMethod('airtel');
  }, [cashEnabled, collectionMethod]);
  const [phoneNo, setPhoneNo] = useState(params.phoneNo || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get values directly from params
  const outstandingBalance = params.balance ? Number(params.balance) : null;
  const loanAmount = params.loanAmount ? Number(params.loanAmount) : null;

  useEffect(() => {
    navigation.setOptions({
      title: 'Record Loan Repayment',
    });
  }, [navigation]);

  useEffect(() => {
    if (params.phoneNo) {
      setPhoneNo(params.phoneNo);
      return;
    }
    const fromClient = clients.find(
      (client) =>
        client.customerNo === params.customerNo ||
        client.name === params.customerName
    )?.phoneNumber;
    if (fromClient) {
      setPhoneNo(fromClient);
    }
  }, [params.phoneNo, params.customerNo, params.customerName, clients]);

  const repaymentAmount = parseFloat(amount || '0');
  const formattedPhone = formatUgandaPhone(phoneNo);
  useAutoSelectNetwork(phoneNo, collectionMethod, setCollectionMethod);
  const needsPhone = collectionMethod !== 'cash';

  const canSubmit = 
    loanNo.trim() !== '' &&
    amount.trim() !== '' &&
    repaymentAmount > 0 &&
    (outstandingBalance === null || repaymentAmount <= outstandingBalance) &&
    (!needsPhone || formattedPhone.length >= 12) &&
    !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit || !agentId) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (collectionMethod === 'cash' && !cashEnabled) {
        throw new Error('Cash collection is not enabled for your account. Use Airtel Money or MTN MoMo.');
      }
      if (collectionMethod === 'cash') {
        await registerLoanRepayment(loanNo, agentId, repaymentAmount);
        Alert.alert(
          'Success',
          `Repayment of ${formatCurrency(repaymentAmount, 'UGX', 0)} has been recorded successfully.`,
          [
            {
              text: 'OK',
              onPress: () => {
                router.back();
              },
            },
          ]
        );
        return;
      }

      const provider = await confirmMoMoProvider(collectionMethod === 'airtel' ? 'airtel' : 'mtn', formattedPhone);
      if (!provider) {
        setIsSubmitting(false);
        return;
      }
      if (provider !== collectionMethod) setCollectionMethod(provider);
      const providerLabel = networkLabel(provider);
      const resultMessage = await sendLoanRepaymentStkPush(
        provider,
        loanNo,
        formattedPhone,
        repaymentAmount
      );

      Alert.alert(
        'STK Push Sent',
        resultMessage ||
          `${providerLabel} prompt sent to ${formattedPhone}. Ask the customer to enter their PIN to complete the repayment.`,
        [
          {
            text: 'OK',
            onPress: () => {
              router.back();
            },
          },
        ]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Unable to process repayment. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAwareForm style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Loan Information</Text>
          {params.customerName && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Customer</Text>
              <Text style={styles.summaryValue}>{params.customerName}</Text>
            </View>
          )}
          {params.loanProduct && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Loan Product</Text>
              <Text style={styles.summaryValue}>{params.loanProduct}</Text>
            </View>
          )}
          {loanAmount !== null && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Loan Amount</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(loanAmount, 'UGX', 0)}
              </Text>
            </View>
          )}
          {outstandingBalance !== null && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Outstanding Balance</Text>
              <Text style={[styles.summaryValue, styles.outstandingBalance]}>
                {formatCurrency(outstandingBalance, 'UGX', 0)}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Loan No *</Text>
          <TextInput
            value={loanNo}
            onChangeText={setLoanNo}
            placeholder="Enter loan number"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSubmitting && !params.loanNo}
            autoCapitalize="characters"
          />
          {!loanNo.trim() && (
            <Text style={styles.errorText}>Please enter a loan number</Text>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Repayment Amount *</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="Enter amount"
            placeholderTextColor="#94A3B8"
            keyboardType="decimal-pad"
            style={styles.input}
            editable={!isSubmitting}
          />
          {repaymentAmount > 0 && (
            <Text style={styles.amountHelper}>
              {formatCurrency(repaymentAmount, 'UGX', 0)}
            </Text>
          )}
          {outstandingBalance !== null && repaymentAmount > outstandingBalance && (
            <Text style={styles.errorText}>
              Amount cannot exceed outstanding balance of {formatCurrency(outstandingBalance, 'UGX', 0)}
            </Text>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Collection Method *</Text>
          <CollectionMethodPicker
            methods={cashEnabled ? undefined : ['airtel', 'mtn']}
            value={collectionMethod}
            onChange={setCollectionMethod}
            disabled={isSubmitting}
          />
          {needsPhone ? (
            <Text style={styles.amountHelper}>
              The customer will receive a prompt on their phone to approve this repayment.
            </Text>
          ) : null}
        </View>

        {needsPhone && (
          <View style={styles.formGroup}>
            <Text style={styles.label}>Mobile Money Number *</Text>
            <FormTextInput
              value={phoneNo}
              onChangeText={setPhoneNo}
              placeholder="e.g. 2567XXXXXXXX"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              style={styles.input}
              editable={!isSubmitting}
              cursorColor={Colors.primary}
              selectionColor={Colors.primary}
              blurOnSubmit={false}
            />
            {phoneNo.trim() !== '' && (
              <Text style={styles.amountHelper}>Sending to {formattedPhone}</Text>
            )}
            <NetworkHint phone={phoneNo} method={collectionMethod} />
            {phoneNo.trim() !== '' && formattedPhone.length < 12 && (
              <Text style={styles.errorText}>Enter a valid Uganda phone number</Text>
            )}
          </View>
        )}

        <Pressable
          onPress={handleSubmit}
          disabled={!canSubmit}
          style={({ pressed }) => [
            styles.submitButton,
            !canSubmit && styles.submitButtonDisabled,
            pressed && canSubmit && styles.submitButtonPressed,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>
              {collectionMethod === 'cash'
                ? 'Record Loan Repayment'
                : collectionMethod === 'airtel'
                  ? 'Send Airtel STK Push'
                  : 'Send MTN MoMo STK Push'}
            </Text>
          )}
        </Pressable>
      </KeyboardAwareForm>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 160,
    gap: 20,
    flexGrow: 1,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 12,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  outstandingBalance: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.error,
  },
  formGroup: {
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
  errorText: {
    fontSize: 12,
    color: Colors.error,
    marginTop: 4,
  },
  amountHelper: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
    marginTop: 4,
  },
  submitButton: {
    marginTop: 12,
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
});

