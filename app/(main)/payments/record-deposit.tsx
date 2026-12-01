import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CollectionMethodPicker, type CollectionMethod } from '@/components/collection-method-picker';
import { KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { MobileMoneyStatusPanel, useMobileMoneyTracker } from '@/components/mobile-money-tracker';
import { Colors } from '@/constants/colors';
import { createCustomerDeposit, getCurrentSavingsCustomers, sendSavingsDepositStkPush } from '@/services/customers';
import { useCashCollection } from '@/store/agentSettingsStore';
import { usePaymentsStore } from '@/store/paymentsStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatUgandaPhone } from '@/utils/format';
import { confirmMoMoProvider, networkLabel } from '@/utils/mobile-network';
import { NetworkHint, useAutoSelectNetwork } from '@/components/network-hint';

/** Reduce any input (07…, 7…, 2567…) to the 9-digit local number */
const toLocalPhone = (input: string) => {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('256')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 9);
};

export default function RecordDepositScreen() {
  // Opened from a customer's savings account: the customer and account are fixed
  const params = useLocalSearchParams<{
    customerNo?: string;
    accountNo?: string;
    customerName?: string;
    phoneNo?: string;
  }>();
  const fixedCustomer = !!params.customerNo;
  const tracker = useMobileMoneyTracker(60);
  const addDeposit = usePaymentsStore((state) => state.addDeposit);
  const agent = useSessionStore((state) => state.agent);
  const { cashEnabled } = useCashCollection('deposit');

  const [savingsCustomers, setSavingsCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(params.customerNo ?? '');
  const [amount, setAmount] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [collectionMethod, setCollectionMethod] = useState<CollectionMethod>('cash');
  const [phoneNo, setPhoneNo] = useState('');

  // Cash collection is switched off for this agent: fall back to mobile money
  useEffect(() => {
    if (!cashEnabled && collectionMethod === 'cash') setCollectionMethod('airtel');
  }, [cashEnabled, collectionMethod]);

  // Fetch savings customers on mount (only once)
  useEffect(() => {
    const fetchSavingsCustomers = async () => {
      if (!hasFetched && !isLoadingCustomers) {
        setHasFetched(true);
        setIsLoadingCustomers(true);
        setError(null);
        try {
          const customers = await getCurrentSavingsCustomers();
          setSavingsCustomers(customers);
        } catch (err: any) {
          setError(err.message || 'Failed to load savings customers');
        } finally {
          setIsLoadingCustomers(false);
        }
      }
    };

    fetchSavingsCustomers();
  }, [hasFetched, isLoadingCustomers]);

  const selectedCustomer = useMemo(
    () =>
      savingsCustomers.find((customer) => customer.customerNo === selectedCustomerId) ??
      (fixedCustomer && selectedCustomerId === params.customerNo
        ? { customerNo: params.customerNo, customerName: params.customerName, phoneNo: params.phoneNo }
        : null),
    [savingsCustomers, selectedCustomerId, fixedCustomer, params.customerNo, params.customerName, params.phoneNo]
  );

  // Prefill the mobile money number with the selected customer's phone
  useEffect(() => {
    const phone = selectedCustomer?.phoneNo || selectedCustomer?.phoneNumber;
    if (phone) setPhoneNo(toLocalPhone(String(phone)));
  }, [selectedCustomer]);

  const isMobileMoney = collectionMethod !== 'cash';
  const phoneValid = /^7\d{8}$/.test(phoneNo);
  const providerLabel = networkLabel(collectionMethod === 'airtel' ? 'airtel' : 'mtn');
  // Inputs are frozen while a prompt is live or once the deposit is confirmed
  const locked = isSaving || tracker.locked;
  useAutoSelectNetwork(phoneNo, collectionMethod, setCollectionMethod, !locked && tracker.status === 'idle');
  
  // Format amount with thousand separators
  const formatAmount = (value: string): string => {
    // Remove all non-digit characters
    const numbers = value.replace(/\D/g, '');
    if (!numbers) return '';
    // Add thousand separators
    return numbers.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  // Handle amount input change
  const handleAmountChange = (value: string) => {
    const formatted = formatAmount(value);
    setAmount(formatted);
  };

  const parsedAmount = Number(amount.replace(/\D/g, ''));
  const canSubmit = Boolean(
    selectedCustomerId && selectedCustomer && parsedAmount > 0 && (!isMobileMoney || phoneValid)
  );

  // Filter savings customers based on search query
  const filteredCustomers = useMemo(() => {
    if (!clientSearchQuery.trim()) {
      return savingsCustomers.slice(0, 500); // Limit to 500 for performance
    }
    const query = clientSearchQuery.toLowerCase();
    return savingsCustomers.filter(
      (customer) =>
        customer.customerName?.toLowerCase().includes(query) ||
        customer.phoneNo?.includes(query) ||
        customer.phoneNumber?.includes(query) ||
        customer.customerNo?.toLowerCase().includes(query)
    );
  }, [savingsCustomers, clientSearchQuery]);

  const handleSubmit = async () => {
    if (!canSubmit || isSaving || !selectedCustomer) {
      return;
    }

    if (!agent?.id) {
      Alert.alert('Error', 'Agent information not available. Please login again.');
      return;
    }

    // Use customerNo as walletNo (as per user requirement)
    const walletNo = selectedCustomer.customerNo;
    if (!walletNo) {
      Alert.alert('Error', 'Wallet number (customerNo) not available for this customer.');
      return;
    }

    if (collectionMethod === 'cash' && !cashEnabled) {
      Alert.alert('Cash collection disabled', 'Use Airtel Money or MTN MoMo for this deposit.');
      return;
    }

    if (isMobileMoney) {
      const provider = await confirmMoMoProvider(collectionMethod === 'airtel' ? 'airtel' : 'mtn', phoneNo);
      if (!provider) return;
      if (provider !== collectionMethod) setCollectionMethod(provider);
      setIsSaving(true);
      try {
        const accountNo = String(
          params.accountNo ??
            selectedCustomer.accountNo ??
            selectedCustomer.customerAccountNo ??
            selectedCustomer.walletNo ??
            walletNo
        );
        const result = await sendSavingsDepositStkPush(
          provider,
          accountNo,
          formatUgandaPhone(phoneNo),
          parsedAmount
        );
        tracker.begin(result.transactionUID);
      } catch (error: any) {
        Alert.alert('Prompt not sent', error.message || 'Unable to send the payment prompt. Please try again.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    setIsSaving(true);
    try {
      // Prepare request payload - using walletNo (customerNo) as customerNo
      const requestPayload = {
        customerNo: walletNo, // This is actually the walletNo
        agentId: agent.id,
        amount: parsedAmount,
      };

      // Console log what we send to the backend

      // Call the API
      const result = await createCustomerDeposit(
        requestPayload.customerNo,
        requestPayload.agentId,
        requestPayload.amount
      );

      // Console log what the backend returns

      // Also store locally for offline tracking
      addDeposit({
        clientId: selectedCustomer.customerNo || '',
        clientName: selectedCustomer.customerName || '',
        customerName: selectedCustomer.customerName || '',
        amount: parsedAmount,
      });

      Alert.alert('Deposit recorded', 'The deposit has been captured successfully.', [
        {
          text: 'OK',
          onPress: () => {
            setIsSaving(false);
            router.back();
          },
        },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Unable to record the deposit. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareForm contentContainerStyle={styles.content}>
        <View style={styles.formGroup}>
          <Text style={styles.label}>Client *</Text>
          {fixedCustomer && selectedCustomer ? (
            <View style={styles.clientSelector}>
              <View style={styles.selectedClientDetails}>
                <Text style={styles.selectedClientName}>{selectedCustomer.customerName || 'Unknown'}</Text>
                <Text style={styles.selectedClientPhone}>
                  {selectedCustomer.phoneNo || selectedCustomer.phoneNumber || 'N/A'}
                </Text>
                <Text style={styles.selectedClientWallet}>
                  Account: {params.accountNo || selectedCustomer.customerNo}
                </Text>
              </View>
            </View>
          ) : isLoadingCustomers ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#0A2351" />
              <Text style={styles.helperText}>Loading savings customers...</Text>
            </View>
          ) : error ? (
            <View style={styles.emptyState}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                onPress={() => {
                  setHasFetched(false);
                  setError(null);
                }}
              >
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            </View>
          ) : savingsCustomers.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.helperText}>
                No savings customers found. Please ensure customers are available in the system.
              </Text>
            </View>
          ) : (
            <>
              <Pressable
                style={[styles.clientSelector, !selectedCustomerId && styles.clientSelectorEmpty]}
                onPress={() => setShowClientModal(true)}
                disabled={locked}
              >
                {selectedCustomer ? (
                  <View style={styles.selectedClientDisplay}>
                    <View style={styles.selectedClientDetails}>
                      <Text style={styles.selectedClientName}>{selectedCustomer.customerName || 'Unknown'}</Text>
                      <Text style={styles.selectedClientPhone}>{selectedCustomer.phoneNo || selectedCustomer.phoneNumber || 'N/A'}</Text>
                      {selectedCustomer.customerNo && (
                        <Text style={styles.selectedClientWallet}>Wallet: {selectedCustomer.customerNo}</Text>
                      )}
                    </View>
                    <Ionicons name="chevron-down" size={20} color={Colors.textSecondary} />
                  </View>
                ) : (
                  <View style={styles.clientSelectorPlaceholder}>
                    <Text style={styles.clientSelectorPlaceholderText}>Select a client</Text>
                    <Ionicons name="chevron-down" size={20} color={Colors.textTertiary} />
                  </View>
                )}
              </Pressable>
              {!selectedCustomerId && savingsCustomers.length > 0 && (
                <Text style={styles.errorText}>Please select a client</Text>
              )}
            </>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Deposit Amount *</Text>
          <View style={styles.amountInputContainer}>
            <Text style={styles.currencySymbol}>UGX</Text>
            <TextInput
              value={amount}
              onChangeText={handleAmountChange}
              placeholder="0"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              style={styles.amountInput}
              editable={!locked}
            />
          </View>
          {parsedAmount > 0 && (
            <Text style={styles.amountHelper}>
              {parsedAmount.toLocaleString('en-US')} UGX
            </Text>
          )}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Collection Method *</Text>
          <CollectionMethodPicker
            value={collectionMethod}
            onChange={setCollectionMethod}
            methods={cashEnabled ? undefined : ['airtel', 'mtn']}
            disabled={locked || tracker.status !== 'idle'}
          />
        </View>

        {isMobileMoney ? (
          <View style={styles.formGroup}>
            <Text style={styles.label}>Mobile Money Number *</Text>
            <View style={styles.amountInputContainer}>
              <Text style={styles.currencySymbol}>+256</Text>
              <TextInput
                value={phoneNo}
                onChangeText={(t) => setPhoneNo(toLocalPhone(t))}
                placeholder="7XX XXX XXX"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                maxLength={13}
                style={styles.amountInput}
                editable={!locked}
              />
            </View>
            {phoneNo.length === 9 && !phoneValid ? (
              <Text style={styles.errorText}>Ugandan mobile numbers start with 7</Text>
            ) : (
              <NetworkHint phone={phoneNo} method={collectionMethod} />
            )}
          </View>
        ) : null}

        <View style={{ marginTop: 8 }}>
          <MobileMoneyStatusPanel
            tracker={tracker}
            target={`+${formatUgandaPhone(phoneNo)}`}
            providerLabel={providerLabel}
            successTitle="Deposit received"
            onResend={handleSubmit}
            resendDisabled={!canSubmit}
            isResending={isSaving}
            onDone={() => router.back()}
          />
        </View>

        {tracker.status === 'idle' ? (
        <Pressable
          onPress={handleSubmit}
          disabled={!canSubmit || isSaving || (!fixedCustomer && (savingsCustomers.length === 0 || isLoadingCustomers))}
          style={({ pressed }) => [
            styles.submitButton,
            (!canSubmit || isSaving || (!fixedCustomer && (savingsCustomers.length === 0 || isLoadingCustomers))) && styles.submitButtonDisabled,
            pressed && canSubmit && styles.submitButtonPressed,
          ]}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>
              {collectionMethod === 'cash'
                ? 'Save Deposit'
                : collectionMethod === 'airtel'
                  ? 'Send Airtel Money Prompt'
                  : 'Send MTN MoMo Prompt'}
            </Text>
          )}
        </Pressable>
        ) : null}
      </KeyboardAwareForm>

      {/* Client Selection Modal */}
      <Modal
        visible={showClientModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowClientModal(false);
          setClientSearchQuery('');
        }}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Client</Text>
            <Pressable
              style={styles.modalCloseButton}
              onPress={() => {
                setShowClientModal(false);
                setClientSearchQuery('');
              }}
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name, phone, or customer number..."
              placeholderTextColor={Colors.textTertiary}
              value={clientSearchQuery}
              onChangeText={setClientSearchQuery}
              autoFocus
            />
            {clientSearchQuery.length > 0 && (
              <Pressable onPress={() => setClientSearchQuery('')} style={styles.clearButton}>
                <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
              </Pressable>
            )}
          </View>

          <FlatList
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            data={filteredCustomers}
            keyExtractor={(item) => item.customerNo || item.customerId || String(Math.random())}
            contentContainerStyle={styles.clientListContent}
            ListEmptyComponent={
              <View style={styles.modalEmptyState}>
                <Ionicons name="people-outline" size={48} color={Colors.textTertiary} />
                <Text style={styles.modalEmptyText}>
                  {clientSearchQuery ? 'No customers found matching your search' : 'No savings customers available'}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.clientListItem,
                  pressed && styles.clientListItemPressed,
                  selectedCustomerId === item.customerNo && styles.clientListItemSelected,
                ]}
                onPress={() => {
                  setSelectedCustomerId(item.customerNo || '');
                  setShowClientModal(false);
                  setClientSearchQuery('');
                }}
              >
                <View style={styles.clientListItemContent}>
                  <View style={styles.clientListItemInfo}>
                    <Text style={styles.clientListItemName}>{item.customerName || 'Unknown'}</Text>
                    <Text style={styles.clientListItemPhone}>{item.phoneNo || item.phoneNumber || 'N/A'}</Text>
                    {item.customerNo && (
                      <Text style={styles.clientListItemCustomerNo}>Wallet: {item.customerNo}</Text>
                    )}
                  </View>
                  {selectedCustomerId === item.customerNo && (
                    <Ionicons name="checkmark-circle" size={24} color={Colors.primary} />
                  )}
                </View>
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    gap: 20,
    paddingBottom: 32,
  },
  formGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A5568',
  },
  helperText: {
    fontSize: 13,
    color: '#718096',
  },
  errorText: {
    fontSize: 12,
    color: '#E53E3E',
    marginTop: 4,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    backgroundColor: '#F7FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyState: {
    padding: 16,
    backgroundColor: '#F7FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  retryButton: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#0A2351',
    alignSelf: 'flex-start',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  clientSelector: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    minHeight: 50,
    justifyContent: 'center',
  },
  clientSelectorEmpty: {
    borderColor: '#E53E3E',
  },
  selectedClientDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectedClientDetails: {
    flex: 1,
  },
  selectedClientName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  selectedClientPhone: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  selectedClientWallet: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  clientSelectorPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clientSelectorPlaceholderText: {
    fontSize: 16,
    color: Colors.textTertiary,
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
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
    marginTop: 4,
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
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  modalCloseButton: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.textPrimary,
    paddingVertical: 8,
  },
  clearButton: {
    padding: 4,
    marginLeft: 8,
  },
  clientListContent: {
    padding: 16,
  },
  clientListItem: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  clientListItemPressed: {
    opacity: 0.7,
  },
  clientListItemSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
    backgroundColor: '#F0F9FF',
  },
  clientListItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  clientListItemInfo: {
    flex: 1,
  },
  clientListItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  clientListItemPhone: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  clientListItemCustomerNo: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  modalEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  modalEmptyText: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});

