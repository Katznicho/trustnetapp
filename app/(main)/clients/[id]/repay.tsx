import { useState } from 'react';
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
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { Picker } from '@react-native-picker/picker';

import { Colors } from '@/constants/colors';
import { useSessionStore } from '@/store/sessionStore';
import { useClientsStore } from '@/store/clientsStore';
import { getPaymentMethods, PaymentMethod, registerLoanRepayment } from '@/services/customers';
import { formatCurrency } from '@/utils/format';
import { useEffect } from 'react';

export default function RepayLoanScreen() {
  const params = useLocalSearchParams<{
    id: string;
    loanId: string;
    loanProduct: string;
    outstandingBalance: string;
  }>();
  const navigation = useNavigation();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const clients = useClientsStore((state) => state.clients);
  const client = clients.find((c) => c.id === params.id);

  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [reference, setReference] = useState('');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [isLoadingMethods, setIsLoadingMethods] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (client) {
      navigation.setOptions({
        title: 'Repay Loan',
      });
    }
  }, [client, navigation]);

  useEffect(() => {
    loadPaymentMethods();
  }, []);

  const loadPaymentMethods = async () => {
    setIsLoadingMethods(true);
    try {
      const methods = await getPaymentMethods();
      setPaymentMethods(methods);
      if (methods.length > 0) {
        setPaymentMethod(methods[0].code || methods[0].name || '');
      }
    } catch (error) {
    } finally {
      setIsLoadingMethods(false);
    }
  };

  const outstandingBalance = parseFloat(params.outstandingBalance || '0');
  const repaymentAmount = parseFloat(amount || '0');

  const canSubmit = 
    amount.trim() !== '' &&
    repaymentAmount > 0 &&
    repaymentAmount <= outstandingBalance &&
    paymentMethod.trim() !== '' &&
    !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit || !agentId || !client) {
      return;
    }

    setIsSubmitting(true);
    try {

      const result = await registerLoanRepayment(
        params.loanId,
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
          <Text style={styles.label}>Payment Method *</Text>
          {isLoadingMethods ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingText}>Loading payment methods...</Text>
            </View>
          ) : (
            <View style={styles.pickerWrapper}>
              <Picker
                selectedValue={paymentMethod}
                onValueChange={setPaymentMethod}
                style={styles.picker}
                enabled={!isSubmitting}
              >
                <Picker.Item label="Select payment method" value="" />
                {paymentMethods.map((method) => (
                  <Picker.Item
                    key={method.id || method.code || method.name}
                    label={method.name || method.code || 'Unknown'}
                    value={method.code || method.name || method.id || ''}
                  />
                ))}
              </Picker>
            </View>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Reference (optional)</Text>
          <TextInput
            value={reference}
            onChangeText={setReference}
            placeholder="Enter payment reference"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            editable={!isSubmitting}
          />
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
            <Text style={styles.submitButtonText}>Process Repayment</Text>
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


