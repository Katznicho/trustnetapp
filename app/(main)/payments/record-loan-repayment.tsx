import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { Colors } from '@/constants/colors';
import { registerLoanRepayment } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency } from '@/utils/format';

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
  }>();
  const navigation = useNavigation();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';

  const [loanNo, setLoanNo] = useState(params.loanNo || '');
  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get values directly from params
  const outstandingBalance = params.balance ? Number(params.balance) : null;
  const loanAmount = params.loanAmount ? Number(params.loanAmount) : null;

  useEffect(() => {
    navigation.setOptions({
      title: 'Record Loan Repayment',
    });
  }, [navigation]);

  const repaymentAmount = parseFloat(amount || '0');

  const canSubmit = 
    loanNo.trim() !== '' &&
    amount.trim() !== '' &&
    repaymentAmount > 0 &&
    (outstandingBalance === null || repaymentAmount <= outstandingBalance) &&
    !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit || !agentId) {
      return;
    }

    setIsSubmitting(true);
    try {

      const result = await registerLoanRepayment(
        loanNo,
        agentId,
        repaymentAmount
      );

      if (typeof result === 'object' && result !== null) {
      }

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
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Unable to process repayment. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.select({ ios: 'padding', android: undefined })}
    >
      <ScrollView contentContainerStyle={styles.content}>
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
            <Text style={styles.submitButtonText}>Record Loan Repayment</Text>
          )}
        </Pressable>
      </ScrollView>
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
    paddingBottom: 32,
    gap: 20,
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

