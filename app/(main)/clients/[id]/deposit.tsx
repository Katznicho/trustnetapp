import { Ionicons } from '@expo/vector-icons';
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
import { useClientsStore } from '@/store/clientsStore';
import { useSavingsStore } from '@/store/savingsStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency } from '@/utils/format';

export default function DepositScreen() {
  const { id: clientId } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const clients = useClientsStore((state) => state.clients);
  const savingsCustomers = useSavingsStore((state) => state.customers);
  const fetchSavingsCustomers = useSavingsStore((state) => state.fetchSavingsCustomers);
  const client = clients.find((c) => c.id === clientId);
  const savingsAccount = savingsCustomers.find(
    (s) => s.customerId === clientId || s.customerNo === client?.customerNo
  );

  const [amount, setAmount] = useState('');
  const [depositType, setDepositType] = useState<'savings' | 'loan'>('savings');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingSavings, setIsLoadingSavings] = useState(false);

  useEffect(() => {
    if (client) {
      navigation.setOptions({
        title: 'Deposit',
      });
    }
  }, [client, navigation]);

  useEffect(() => {
    const loadSavingsData = async () => {
      if (client?.customerNo) {
        setIsLoadingSavings(true);
        try {
          await fetchSavingsCustomers();
        } catch (error) {
        } finally {
          setIsLoadingSavings(false);
        }
      }
    };
    loadSavingsData();
  }, [client]);

  const depositAmount = parseFloat(amount || '0');
  const currentBalance = savingsAccount?.savingsBalance || 0;
  const canSubmit = amount.trim() !== '' && depositAmount > 0 && !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit || !client) {
      return;
    }

    setIsSubmitting(true);
    try {
      // TODO: Call deposit API

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));

      Alert.alert(
        'Success',
        `Deposit of ${formatCurrency(depositAmount, 'UGX', 0)} has been recorded successfully.${depositType === 'savings' ? `\n\nNew balance: ${formatCurrency(currentBalance + depositAmount, 'UGX', 0)}` : ''}`,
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
      Alert.alert('Error', error.message || 'Unable to process deposit. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.select({ ios: 'padding', android: undefined })}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Ionicons name="person-circle" size={48} color={Colors.primary} />
            <View style={styles.infoHeaderText}>
              <Text style={styles.infoTitle}>{client?.name || 'N/A'}</Text>
              <Text style={styles.infoSubtitle}>{client?.phoneNumber || 'N/A'}</Text>
            </View>
          </View>
          {savingsAccount && (
            <View style={styles.balanceCard}>
              <Text style={styles.balanceLabel}>Current Savings Balance</Text>
              <Text style={styles.balanceAmount}>
                {formatCurrency(currentBalance, 'UGX', 0)}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Deposit Type *</Text>
          <View style={styles.typeButtons}>
            <Pressable
              style={[
                styles.typeButton,
                depositType === 'savings' && styles.typeButtonActive,
              ]}
              onPress={() => setDepositType('savings')}
              disabled={isSubmitting}
            >
              <Ionicons
                name="wallet"
                size={20}
                color={depositType === 'savings' ? Colors.textInverse : Colors.primary}
              />
              <Text
                style={[
                  styles.typeButtonText,
                  depositType === 'savings' && styles.typeButtonTextActive,
                ]}
              >
                Savings
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.typeButton,
                depositType === 'loan' && styles.typeButtonActive,
              ]}
              onPress={() => setDepositType('loan')}
              disabled={isSubmitting}
            >
              <Ionicons
                name="document-text"
                size={20}
                color={depositType === 'loan' ? Colors.textInverse : Colors.primary}
              />
              <Text
                style={[
                  styles.typeButtonText,
                  depositType === 'loan' && styles.typeButtonTextActive,
                ]}
              >
                Loan Payment
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Deposit Amount *</Text>
          <View style={styles.amountInputContainer}>
            <Text style={styles.currencySymbol}>UGX</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor="#94A3B8"
              keyboardType="decimal-pad"
              style={styles.amountInput}
              editable={!isSubmitting}
            />
          </View>
          {depositAmount > 0 && (
            <Text style={styles.amountHelper}>
              {formatCurrency(depositAmount, 'UGX', 0)}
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
            <Text style={styles.submitButtonText}>Process Deposit</Text>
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
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 16,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoHeaderText: {
    flex: 1,
    gap: 4,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  infoSubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  balanceCard: {
    backgroundColor: Colors.infoLight,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  balanceAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  typeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  typeButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  typeButtonTextActive: {
    color: Colors.textInverse,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  amountHelper: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 4,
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

