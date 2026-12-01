import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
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
import { useCashCollection } from '@/store/agentSettingsStore';
import { FormTextInput, KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { Colors } from '@/constants/colors';
import { getAllLoans, registerLoanRepayment, sendLoanRepaymentStkPush } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency, formatUgandaPhone, getLoanPhoneNumber } from '@/utils/format';
import { confirmMoMoProvider, networkLabel } from '@/utils/mobile-network';
import { NetworkHint, useAutoSelectNetwork } from '@/components/network-hint';

export default function RecordRepaymentScreen() {
  const agent = useSessionStore((state) => state.agent);
  const clients = useClientsStore((state) => state.clients);

  const [loans, setLoans] = useState<any[]>([]);
  const [selectedLoanId, setSelectedLoanId] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [collectionMethod, setCollectionMethod] = useState<CollectionMethod>('cash');
  const { cashEnabled } = useCashCollection('loanCollection');

  // Cash collection is switched off for this agent: fall back to mobile money
  useEffect(() => {
    if (!cashEnabled && collectionMethod === 'cash') setCollectionMethod('airtel');
  }, [cashEnabled, collectionMethod]);
  const [phoneNo, setPhoneNo] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingLoans, setIsLoadingLoans] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanSearchQuery, setLoanSearchQuery] = useState('');

  // Fetch loans on mount (only once)
  useEffect(() => {
    const fetchLoans = async () => {
      if (!hasFetched && !isLoadingLoans) {
        setHasFetched(true);
        setIsLoadingLoans(true);
        setError(null);
        try {
          const loansData = await getAllLoans();
          // Filter loans with outstanding balance > 0
          const loansWithBalance = loansData.filter(
            (loan: any) => loan.balance != null && Number(loan.balance) > 0
          );
          setLoans(loansWithBalance);
        } catch (err: any) {
          setError(err.message || 'Failed to load loans');
        } finally {
          setIsLoadingLoans(false);
        }
      }
    };

    fetchLoans();
  }, [hasFetched, isLoadingLoans]);

  const selectedLoan = loans.find((loan) => loan.loanNo === selectedLoanId) ?? null;

  useEffect(() => {
    if (!selectedLoan) {
      setPhoneNo('');
      return;
    }
    const fromLoan = getLoanPhoneNumber(selectedLoan);
    const fromClient = clients.find(
      (client) =>
        client.customerNo === selectedLoan.customerNo ||
        client.id === selectedLoan.customerNo ||
        client.id === selectedLoan.customerId
    )?.phoneNumber;
    setPhoneNo(fromLoan || fromClient || '');
  }, [selectedLoanId, selectedLoan, clients]);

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
  const outstandingBalance = selectedLoan?.balance ? Number(selectedLoan.balance) : null;
  const formattedPhone = formatUgandaPhone(phoneNo);
  useAutoSelectNetwork(phoneNo, collectionMethod, setCollectionMethod);
  const needsPhone = collectionMethod !== 'cash';
  const canSubmit = Boolean(
    selectedLoanId &&
    selectedLoan &&
    parsedAmount > 0 &&
    (outstandingBalance === null || parsedAmount <= outstandingBalance) &&
    (!needsPhone || formattedPhone.length >= 12)
  );

  // Filter loans based on search query
  const filteredLoans = useMemo(() => {
    if (!loanSearchQuery.trim()) {
      return loans.slice(0, 500); // Limit to 500 for performance
    }
    const query = loanSearchQuery.toLowerCase();
    return loans.filter(
      (loan) =>
        loan.customerName?.toLowerCase().includes(query) ||
        loan.loanNo?.toLowerCase().includes(query) ||
        loan.loanProductName?.toLowerCase().includes(query) ||
        loan.customerNo?.toLowerCase().includes(query)
    );
  }, [loans, loanSearchQuery]);

  const handleSubmit = async () => {
    if (!canSubmit || isSaving || !selectedLoan) {
      return;
    }

    if (!agent?.id) {
      Alert.alert('Error', 'Agent information not available. Please login again.');
      return;
    }

    if (!selectedLoan.loanNo) {
      Alert.alert('Error', 'Loan number not available for this loan.');
      return;
    }

    setIsSaving(true);
    try {
      if (collectionMethod === 'cash' && !cashEnabled) {
        throw new Error('Cash collection is not enabled for your account. Use Airtel Money or MTN MoMo.');
      }
      if (collectionMethod === 'cash') {
        await registerLoanRepayment(selectedLoan.loanNo, agent.id, parsedAmount);
        Alert.alert(
          'Success',
          `Repayment of ${formatCurrency(parsedAmount, 'UGX', 0)} has been recorded successfully.`,
          [
            {
              text: 'OK',
              onPress: () => {
                setIsSaving(false);
                router.back();
              },
            },
          ]
        );
        return;
      }

      const provider = await confirmMoMoProvider(collectionMethod === 'airtel' ? 'airtel' : 'mtn', formattedPhone);
      if (!provider) {
        setIsSaving(false);
        return;
      }
      if (provider !== collectionMethod) setCollectionMethod(provider);
      const providerLabel = networkLabel(provider);
      const resultMessage = await sendLoanRepaymentStkPush(
        provider,
        selectedLoan.loanNo,
        formattedPhone,
        parsedAmount
      );

      Alert.alert(
        'STK Push Sent',
        resultMessage ||
          `${providerLabel} prompt sent to ${formattedPhone}. Ask the customer to enter their PIN to complete the repayment.`,
        [
          {
            text: 'OK',
            onPress: () => {
              setIsSaving(false);
              router.back();
            },
          },
        ]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Unable to process repayment. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareForm contentContainerStyle={styles.content}>
        <View style={styles.formGroup}>
          <Text style={styles.label}>Loan *</Text>
          {isLoadingLoans ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#0A2351" />
              <Text style={styles.helperText}>Loading loans...</Text>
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
          ) : loans.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.helperText}>
                No loans with outstanding balance found. All loans are fully paid.
              </Text>
            </View>
          ) : (
            <>
              <Pressable
                style={[styles.loanSelector, !selectedLoanId && styles.loanSelectorEmpty]}
                onPress={() => setShowLoanModal(true)}
                disabled={isSaving}
              >
                {selectedLoan ? (
                  <View style={styles.selectedLoanDisplay}>
                    <View style={styles.selectedLoanDetails}>
                      <Text style={styles.selectedLoanName}>
                        {selectedLoan.customerName || 'Unknown'}
                      </Text>
                      <Text style={styles.selectedLoanProduct}>
                        {selectedLoan.loanProductName || selectedLoan.loanProduct || 'N/A'}
                      </Text>
                      <Text style={styles.selectedLoanNo}>Loan No: {selectedLoan.loanNo}</Text>
                      {outstandingBalance !== null && (
                        <Text style={styles.selectedLoanBalance}>
                          Balance: {formatCurrency(outstandingBalance, 'UGX', 0)}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-down" size={20} color={Colors.textSecondary} />
                  </View>
                ) : (
                  <View style={styles.loanSelectorPlaceholder}>
                    <Text style={styles.loanSelectorPlaceholderText}>Select a loan</Text>
                    <Ionicons name="chevron-down" size={20} color={Colors.textTertiary} />
                  </View>
                )}
              </Pressable>
              {!selectedLoanId && loans.length > 0 && (
                <Text style={styles.errorText}>Please select a loan</Text>
              )}
            </>
          )}
        </View>

        {selectedLoan && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Loan Information</Text>
            {selectedLoan.customerName && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Customer</Text>
                <Text style={styles.summaryValue}>{selectedLoan.customerName}</Text>
              </View>
            )}
            {selectedLoan.loanProductName && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Loan Product</Text>
                <Text style={styles.summaryValue}>
                  {selectedLoan.loanProductName || selectedLoan.loanProduct}
                </Text>
              </View>
            )}
            {selectedLoan.loanAmount && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Loan Amount</Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(Number(selectedLoan.loanAmount), 'UGX', 0)}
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
        )}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Repayment Amount *</Text>
          <View style={styles.amountInputContainer}>
            <Text style={styles.currencySymbol}>UGX</Text>
            <TextInput
              value={amount}
              onChangeText={handleAmountChange}
              placeholder="0"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              style={styles.amountInput}
              editable={!isSaving}
            />
          </View>
          {parsedAmount > 0 && (
            <Text style={styles.amountHelper}>
              {parsedAmount.toLocaleString('en-US')} UGX
            </Text>
          )}
          {outstandingBalance !== null && parsedAmount > outstandingBalance && (
            <Text style={styles.errorText}>
              Amount cannot exceed outstanding balance of {formatCurrency(outstandingBalance, 'UGX', 0)}
            </Text>
          )}
          <Text style={styles.helperText}>Enter the repayment amount in Ugandan Shillings</Text>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Collection Method *</Text>
          <CollectionMethodPicker
            methods={cashEnabled ? undefined : ['airtel', 'mtn']}
            value={collectionMethod}
            onChange={setCollectionMethod}
            disabled={isSaving}
          />
          {needsPhone ? (
            <Text style={styles.helperText}>
              The customer will receive a prompt on their phone to approve this repayment.
            </Text>
          ) : (
            <Text style={styles.helperText}>Record a cash repayment against this loan.</Text>
          )}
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
              style={styles.phoneInput}
              editable={!isSaving}
              cursorColor={Colors.primary}
              selectionColor={Colors.primary}
              blurOnSubmit={false}
            />
            {phoneNo.trim() !== '' && (
              <Text style={styles.phonePreview}>Sending to {formattedPhone}</Text>
            )}
            <NetworkHint phone={phoneNo} method={collectionMethod} />
            {phoneNo.trim() !== '' && formattedPhone.length < 12 && (
              <Text style={styles.errorText}>Enter a valid Uganda phone number</Text>
            )}
          </View>
        )}

        <Pressable
          onPress={handleSubmit}
          disabled={!canSubmit || isSaving || loans.length === 0 || !selectedLoanId || isLoadingLoans}
          style={({ pressed }) => [
            styles.submitButton,
            (!canSubmit || isSaving || loans.length === 0 || !selectedLoanId || isLoadingLoans) &&
              styles.submitButtonDisabled,
            pressed && canSubmit && styles.submitButtonPressed,
          ]}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>
              {collectionMethod === 'cash'
                ? 'Record Repayment'
                : collectionMethod === 'airtel'
                  ? 'Send Airtel STK Push'
                  : 'Send MTN MoMo STK Push'}
            </Text>
          )}
        </Pressable>
      </KeyboardAwareForm>

      {/* Loan Selection Modal */}
      <Modal
        visible={showLoanModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowLoanModal(false);
          setLoanSearchQuery('');
        }}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Loan</Text>
            <Pressable
              style={styles.modalCloseButton}
              onPress={() => {
                setShowLoanModal(false);
                setLoanSearchQuery('');
              }}
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by customer name, loan number, or product..."
              placeholderTextColor={Colors.textTertiary}
              value={loanSearchQuery}
              onChangeText={setLoanSearchQuery}
              autoFocus
            />
            {loanSearchQuery.length > 0 && (
              <Pressable onPress={() => setLoanSearchQuery('')} style={styles.clearButton}>
                <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
              </Pressable>
            )}
          </View>

          <FlatList
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            data={filteredLoans}
            keyExtractor={(item) => item.loanNo || item.loanId || String(Math.random())}
            contentContainerStyle={styles.loanListContent}
            ListEmptyComponent={
              <View style={styles.modalEmptyState}>
                <Ionicons name="document-outline" size={48} color={Colors.textTertiary} />
                <Text style={styles.modalEmptyText}>
                  {loanSearchQuery
                    ? 'No loans found matching your search'
                    : 'No loans with outstanding balance available'}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const balance = item.balance ? Number(item.balance) : 0;
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.loanListItem,
                    pressed && styles.loanListItemPressed,
                    selectedLoanId === item.loanNo && styles.loanListItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedLoanId(item.loanNo || '');
                    setShowLoanModal(false);
                    setLoanSearchQuery('');
                  }}
                >
                  <View style={styles.loanListItemContent}>
                    <View style={styles.loanListItemInfo}>
                      <Text style={styles.loanListItemName}>
                        {item.customerName || 'Unknown'}
                      </Text>
                      <Text style={styles.loanListItemProduct}>
                        {item.loanProductName || item.loanProduct || 'N/A'}
                      </Text>
                      <Text style={styles.loanListItemLoanNo}>Loan No: {item.loanNo}</Text>
                      {balance > 0 && (
                        <Text style={styles.loanListItemBalance}>
                          Balance: {formatCurrency(balance, 'UGX', 0)}
                        </Text>
                      )}
                    </View>
                    {selectedLoanId === item.loanNo && (
                      <Ionicons name="checkmark-circle" size={24} color={Colors.primary} />
                    )}
                  </View>
                </Pressable>
              );
            }}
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
  scroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 20,
    paddingBottom: 160,
    flexGrow: 1,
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
  loanSelector: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    minHeight: 50,
    justifyContent: 'center',
  },
  loanSelectorEmpty: {
    borderColor: '#E53E3E',
  },
  selectedLoanDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectedLoanDetails: {
    flex: 1,
  },
  selectedLoanName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  selectedLoanProduct: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  selectedLoanNo: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  selectedLoanBalance: {
    fontSize: 12,
    color: Colors.error,
    fontWeight: '600',
    marginTop: 2,
  },
  loanSelectorPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loanSelectorPlaceholderText: {
    fontSize: 16,
    color: Colors.textTertiary,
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
  phoneInput: {
    borderWidth: 1,
    borderColor: '#CBD5E0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
    color: Colors.textPrimary,
  },
  phonePreview: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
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
  loanListContent: {
    padding: 16,
  },
  loanListItem: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  loanListItemPressed: {
    opacity: 0.7,
  },
  loanListItemSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
    backgroundColor: '#F0F9FF',
  },
  loanListItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  loanListItemInfo: {
    flex: 1,
  },
  loanListItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  loanListItemProduct: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  loanListItemLoanNo: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginBottom: 2,
  },
  loanListItemBalance: {
    fontSize: 12,
    color: Colors.error,
    fontWeight: '600',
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

