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
import { router, useLocalSearchParams, useNavigation } from 'expo-router';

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

export default function RepayLoanScreen() {
  const params = useLocalSearchParams<{
    id: string;
    loanId: string;
    loanNo?: string;
    loanProduct: string;
    outstandingBalance: string;
  }>();
  const navigation = useNavigation();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const clients = useClientsStore((state) => state.clients);
  const client = clients.find((c) => c.id === params.id);

  const [amount, setAmount] = useState('');
  const [collectionMethod, setCollectionMethod] = useState<CollectionMethod>('cash');
  const { cashEnabled } = useCashCollection('loanCollection');

  // Cash collection is switched off for this agent: fall back to mobile money
  useEffect(() => {
    if (!cashEnabled && collectionMethod === 'cash') setCollectionMethod('airtel');
  }, [cashEnabled, collectionMethod]);
  const [phoneNo, setPhoneNo] = useState(client?.phoneNumber || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (client) {
      navigation.setOptions({
        title: 'Repay Loan',
      });
    }
  }, [client, navigation]);

  useEffect(() => {
    if (client?.phoneNumber) {
      setPhoneNo(client.phoneNumber);
    }
  }, [client?.phoneNumber]);

  const outstandingBalance = parseFloat(params.outstandingBalance || '0');
  const repaymentAmount = parseFloat(amount || '0');
  const formattedPhone = formatUgandaPhone(phoneNo);
  useAutoSelectNetwork(phoneNo, collectionMethod, setCollectionMethod);
  const needsPhone = collectionMethod !== 'cash';
  const loanNo = params.loanNo || params.loanId;

  const canSubmit = 
    amount.trim() !== '' &&
    repaymentAmount > 0 &&
    repaymentAmount <= outstandingBalance &&
    (!needsPhone || formattedPhone.length >= 12) &&
    !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit || !agentId || !client) {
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
          <Text style={styles.summaryTitle}>Loan Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Loan Product</Text>
            <Text style={styles.summaryValue}>{params.loanProduct || 'N/A'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Outstanding Balance</Text>
            <Text style={[styles.summaryValue, styles.outstandingAmount]}>
              {formatCurrency(outstandingBalance, 'UGX', 0)}
            </Text>
          </View>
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
          {repaymentAmount > outstandingBalance && (
            <Text style={styles.errorText}>
              Amount cannot exceed outstanding balance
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
            <Text style={styles.loadingText}>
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
              <Text style={styles.loadingText}>Sending to {formattedPhone}</Text>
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
                ? 'Process Repayment'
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
  outstandingAmount: {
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
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  picker: {
    height: 50,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#4A5568',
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


