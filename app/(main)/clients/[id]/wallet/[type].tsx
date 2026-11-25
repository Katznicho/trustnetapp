import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as FileSystem from 'expo-file-system/legacy';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Pdf from 'react-native-pdf';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';
import { getCustomerAccountsAlt, getCustomerAccountStatement, getCustomerAccountTransactionHistory } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';
import { usePaymentsStore } from '@/store/paymentsStore';
import { formatCurrency } from '@/utils/format';

type WalletType = 'deposit' | 'loan';

interface StatementTransaction {
  date?: string;
  description?: string;
  debit?: number;
  credit?: number;
  balance?: number;
  reference?: string;
  [key: string]: any;
}

export default function WalletStatementScreen() {
  const params = useLocalSearchParams<{ id: string; customerNo?: string; type: WalletType; accountNo?: string }>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const clients = useClientsStore((state) => state.clients);
  const allClients = useClientsStore((state) => state.allClients);
  const payments = usePaymentsStore((state) => state.payments);
  const deposits = usePaymentsStore((state) => state.deposits);

  const [client, setClient] = useState<any>(null);
  const [account, setAccount] = useState<any>(null);
  const [transactions, setTransactions] = useState<StatementTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingStatement, setIsLoadingStatement] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const [showPdf, setShowPdf] = useState(false);
  // Initialize dates properly - avoid mutating date objects
  const getInitialStartDate = () => {
    const date = new Date();
    date.setMonth(date.getMonth() - 1);
    return date;
  };

  const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>({
    start: getInitialStartDate(),
    end: new Date(),
  });
  const [showDateModal, setShowDateModal] = useState(false);
  const [tempStartDate, setTempStartDate] = useState<Date>(getInitialStartDate());
  const [tempEndDate, setTempEndDate] = useState<Date>(new Date());
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);

  const walletType = (params.type || 'deposit') as WalletType;
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const customerNo = params.customerNo || (client as any)?.customerNo || id;
  const accountNo = params.accountNo;

  // Debug: Log when pdfUri or showPdf changes
  useEffect(() => {
  }, [pdfUri, showPdf]);

  useEffect(() => {
    if (id) {
      const foundClient = clients.find((c) => c.id === id) || 
                         allClients.find((c) => c.id === id) ||
                         clients.find((c) => c.id === String(id)) ||
                         allClients.find((c) => c.id === String(id));
      
      if (foundClient) {
        setClient(foundClient);
        loadAccountData((foundClient as any).customerNo || foundClient.id);
      } else {
        setError('Client not found');
        setIsLoading(false);
      }
    }
  }, [id, clients, allClients]);


  const loadAccountData = async (customerNumber: string) => {
    try {
      setIsLoading(true);
      setError(null);
      // Get customer accounts from backend
      const accounts = await getCustomerAccountsAlt(customerNumber);
      
      // Find the appropriate account
      let targetAccount: any = null;
      
      if (accountNo) {
        // If accountNo is provided, find the exact account
        targetAccount = accounts.find((acc: any) => {
          const accNo = acc.accountNo || acc.accountNumber || acc.no;
          return accNo === accountNo;
        });
      } else {
        // Otherwise, find by wallet type
        targetAccount = accounts.find((acc: any) => {
          const accountName = (acc.accountName || acc.name || '').toLowerCase();
          const accountType = (acc.accountType || acc.type || '').toLowerCase();
          
          if (walletType === 'deposit') {
            return accountName.includes('deposit') || 
                   accountType.includes('deposit') || 
                   accountType.includes('savings') ||
                   accountType.includes('current savings');
          } else {
            return accountName.includes('loan') || 
                   accountType.includes('loan');
          }
        });
      }

      if (targetAccount) {
        const accNo = targetAccount.accountNo || targetAccount.accountNumber || targetAccount.no;
        const accountName = targetAccount.accountType || targetAccount.accountName || targetAccount.name;
        
        
        setAccount({
          ...targetAccount,
          accountNo: accNo,
          accountNumber: accNo,
          accountName: accountName,
        });
        
        // Call CustomerAccountStatement with the specific account number
        await loadStatement(accNo);
      } else {
        // If no account found, still try to load statement
        setAccount({ 
          accountNo: accountNo || customerNumber, 
          accountNumber: accountNo || customerNumber,
          accountName: targetAccount?.accountName || targetAccount?.accountType || targetAccount?.name
        });
        if (accountNo || customerNumber) {
          await loadStatement(accountNo || customerNumber);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load account information');
      if (accountNo || customerNumber) {
        setAccount({ 
          accountNo: accountNo || customerNumber, 
          accountNumber: accountNo || customerNumber,
          accountName: undefined
        });
        await loadStatement(accountNo || customerNumber);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loadStatement = async (accountNo: string) => {
    try {
      setIsLoadingStatement(true);
      setError(null);

      // Use wallet/account number as customerNo for the SOAP call
      // GetCustomerLedgerEntries uses wallet/account number for transaction history
      const statement = await getCustomerAccountTransactionHistory(accountNo);
      
      // Extract transactions array from response
      let statementTransactions: any[] = [];
      
      if (Array.isArray(statement)) {
        statementTransactions = statement;
      } else if (statement && typeof statement === 'object') {
        // Find any array property in the response
        const keys = Object.keys(statement);
        const arrayKey = keys.find(k => Array.isArray(statement[k]));
        
        if (arrayKey) {
          statementTransactions = statement[arrayKey];
        } else if (keys.length > 0) {
          // If no array found, treat the object itself as a single transaction
          statementTransactions = [statement];
        }
      }

      // Use the data as-is from API - no mapping, no transformation, no hardcoding
      // Empty array is a valid response (no transactions), not an error
      setTransactions(statementTransactions);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load transaction history');
      setTransactions([]);
    } finally {
      setIsLoadingStatement(false);
    }
  };


  const handleDownload = () => {
    // Show date picker modal - ensure we create new Date objects to avoid reference issues
    setTempStartDate(new Date(dateRange.start));
    setTempEndDate(new Date(dateRange.end));
    setShowDateModal(true);
  };

  const handleConfirmDates = async () => {
    // Validate date range
    if (tempStartDate > tempEndDate) {
      Alert.alert('Invalid Date Range', 'Start date must be before end date.');
      return;
    }

    // Update the date range state
    setDateRange({
      start: new Date(tempStartDate),
      end: new Date(tempEndDate),
    });

    setShowDateModal(false);
    
    if (!account?.accountNo && !account?.accountNumber && !accountNo) {
      Alert.alert('Error', 'Account number is required to view statement.');
      return;
    }

    try {
      setIsDownloading(true);

      const accountNumber = account?.accountNo || account?.accountNumber || accountNo;
      const startDate = tempStartDate.toISOString().split('T')[0];
      const endDate = tempEndDate.toISOString().split('T')[0];

      const statement = await getCustomerAccountStatement(accountNumber, startDate, endDate);
      
      // API returns base64 string directly - save to file
      const base64Data = String(statement).replace(/^data:application\/pdf;base64,/, '');
      
      // Save PDF to temporary file
      const dateStr = new Date().toISOString().split('T')[0];
      const filename = `Statement_${accountNumber}_${dateStr}.pdf`;
      const fileUri = `${FileSystem.cacheDirectory}${filename}`;

      await FileSystem.writeAsStringAsync(fileUri, base64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });

      
      // Set PDF file URI and show PDF viewer (react-native-pdf)
      const fileUriForPdf = Platform.OS === 'ios' ? fileUri : `file://${fileUri}`;
      setPdfUri(fileUriForPdf);
      setShowPdf(true);
      
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to load statement. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  useLayoutEffect(() => {
    // Use account name from backend, or fallback to default
    const displayName = account?.accountName || account?.accountType || 
                      (walletType === 'deposit' ? 'Deposit Wallet' : 'Loan Wallet');
    navigation.setOptions({
      title: displayName,
    });
  }, [walletType, navigation, account]);

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: Math.max(insets.top, 20) }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading wallet information...</Text>
      </View>
    );
  }

  // Use account name from backend, or fallback to default
  const walletName = account?.accountName || account?.accountType || 
                    (walletType === 'deposit' ? 'Deposit Wallet' : 'Loan Wallet');
  
  // Use balance from account if available, otherwise calculate from transactions
  const totalBalance = account?.balance !== undefined && account?.balance !== null
    ? account.balance 
    : transactions.reduce((sum, txn) => {
        if (txn.balance !== undefined && txn.balance !== null) return txn.balance;
        return sum + (txn.credit || 0) - (txn.debit || 0);
      }, 0);

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 20) }]}
      >
        {/* Account Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{walletName}</Text>
          {account && (
            <>
              <View style={styles.accountInfo}>
                <Text style={styles.accountLabel}>Account Name</Text>
                <Text style={styles.accountValue}>
                  {account.accountName || account.accountType || account.name || walletName}
                </Text>
              </View>
              <View style={styles.accountInfo}>
                <Text style={styles.accountLabel}>Account Number</Text>
                <Text style={styles.accountValue}>
                  {account.accountNo || account.accountNumber || account.no || ''}
                </Text>
              </View>
            </>
          )}
          <View style={styles.balanceContainer}>
            <Text style={styles.balanceLabel}>Current Balance</Text>
            <Text style={styles.balanceValue}>
              {formatCurrency(Math.abs(totalBalance), 'UGX', 0)}
            </Text>
          </View>
        </View>

        {/* Deposit into this savings account */}
        {walletType === 'deposit' ? (
          <Pressable
            style={({ pressed }) => [styles.depositButton, pressed && styles.downloadButtonPressed]}
            onPress={() =>
              router.push({
                pathname: '/(main)/payments/record-deposit',
                params: {
                  customerNo: String(customerNo ?? ''),
                  accountNo: String(account?.accountNo || account?.accountNumber || ''),
                  customerName: client?.name || (client as any)?.customerName || '',
                  phoneNo: client?.phoneNumber || (client as any)?.phoneNo || '',
                },
              })
            }
          >
            <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
            <Text style={styles.downloadButtonText}>Deposit</Text>
          </Pressable>
        ) : null}

        {/* Download Button */}
        <Pressable
          style={({ pressed }) => [
            styles.downloadButton,
            pressed && styles.downloadButtonPressed,
            isDownloading && styles.downloadButtonDisabled,
          ]}
          onPress={handleDownload}
          disabled={isDownloading}
        >
          {isDownloading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Ionicons name="document-text-outline" size={20} color="#FFFFFF" />
              <Text style={styles.downloadButtonText}>View Statement</Text>
            </>
          )}
        </Pressable>

        {/* Transactions */}
        <View style={styles.transactionsContainer}>
          <Text style={styles.transactionsTitle}>Transaction History</Text>
          
          {isLoadingStatement ? (
            <View style={styles.loadingTransactions}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingTransactionsText}>Loading transactions...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : transactions.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="document-outline" size={48} color={Colors.textTertiary} />
              <Text style={styles.emptyText}>No transactions found</Text>
              <Text style={styles.emptySubtext}>
                {walletType === 'deposit' 
                  ? 'Deposit transactions will appear here'
                  : 'Loan repayment transactions will appear here'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={transactions}
              keyExtractor={(item, index) => `${item.postingDate}-${index}`}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <View style={styles.transactionItem}>
                  <View style={styles.transactionHeader}>
                    <View style={styles.transactionInfo}>
                      <Text style={styles.transactionDescription}>
                        {item.description}
                      </Text>
                      <Text style={styles.transactionDate}>
                        {item.postingDate}
                      </Text>
                    </View>
                    <View style={styles.transactionAmounts}>
                      <Text style={[
                        styles.transactionAmount,
                        item.amount >= 0 ? styles.creditAmount : styles.debitAmount
                      ]}>
                        {formatCurrency(item.amount, 'UGX', 0)}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            />
          )}
        </View>
      </ScrollView>

      {/* PDF Viewer Modal */}
      <Modal
        visible={showPdf}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowPdf(false);
          setPdfUri(null);
        }}
      >
        <View style={styles.pdfModalContainer}>
          <View style={[styles.pdfModalHeader, { paddingTop: Math.max(insets.top, 20) }]}>
            <Text style={styles.pdfModalTitle}>Account Statement</Text>
            <Pressable
              onPress={() => {
                setShowPdf(false);
                setPdfUri(null);
              }}
              style={styles.pdfModalCloseButton}
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>
          {pdfUri ? (
            <Pdf
              source={{ uri: pdfUri }}
              style={styles.pdfViewer}
              trustAllCerts={false}
              onLoadComplete={(numberOfPages: number) => {
              }}
              onError={(error: any) => {
                Alert.alert('Error', 'Failed to load PDF. Please try again.');
              }}
              onPageChanged={(page: number, numberOfPages: number) => {
              }}
            />
          ) : (
            <View style={styles.pdfLoadingContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.pdfLoadingText}>Loading PDF...</Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Date Picker Modal */}
      <Modal
        visible={showDateModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowDateModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Date Range</Text>
              <Pressable
                onPress={() => setShowDateModal(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Start Date */}
              <View style={styles.datePickerSection}>
                <Text style={styles.dateLabel}>Start Date</Text>
                <Pressable
                  style={styles.dateButton}
                  onPress={() => {
                    if (Platform.OS === 'ios') {
                      setShowStartDatePicker(true);
                    } else {
                      setShowStartDatePicker(true);
                    }
                  }}
                >
                  <Text style={styles.dateButtonText}>
                    {tempStartDate.toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </Text>
                  <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
                </Pressable>
                {Platform.OS === 'android' && showStartDatePicker && (
                  <DateTimePicker
                    value={tempStartDate}
                    mode="date"
                    display="default"
                    maximumDate={tempEndDate}
                    onChange={(event, selectedDate) => {
                      setShowStartDatePicker(false);
                      if (selectedDate) {
                        setTempStartDate(selectedDate);
                      }
                    }}
                  />
                )}
              </View>

              {/* End Date */}
              <View style={styles.datePickerSection}>
                <Text style={styles.dateLabel}>End Date</Text>
                <Pressable
                  style={styles.dateButton}
                  onPress={() => {
                    if (Platform.OS === 'ios') {
                      setShowEndDatePicker(true);
                    } else {
                      setShowEndDatePicker(true);
                    }
                  }}
                >
                  <Text style={styles.dateButtonText}>
                    {tempEndDate.toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </Text>
                  <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
                </Pressable>
                {Platform.OS === 'android' && showEndDatePicker && (
                  <DateTimePicker
                    value={tempEndDate}
                    mode="date"
                    display="default"
                    minimumDate={tempStartDate}
                    maximumDate={new Date()}
                    onChange={(event, selectedDate) => {
                      setShowEndDatePicker(false);
                      if (selectedDate) {
                        setTempEndDate(selectedDate);
                      }
                    }}
                  />
                )}
              </View>

              {/* iOS Date Pickers */}
              {Platform.OS === 'ios' && showStartDatePicker && (
                <Modal
                  visible={showStartDatePicker}
                  transparent
                  animationType="slide"
                  onRequestClose={() => setShowStartDatePicker(false)}
                >
                  <View style={styles.iosDatePickerOverlay}>
                    <View style={styles.iosDatePickerContent}>
                      <View style={styles.iosDatePickerHeader}>
                        <Pressable
                          onPress={() => setShowStartDatePicker(false)}
                          style={styles.iosDatePickerButton}
                        >
                          <Text style={styles.iosDatePickerButtonText}>Cancel</Text>
                        </Pressable>
                        <Text style={styles.iosDatePickerTitle}>Start Date</Text>
                        <Pressable
                          onPress={() => setShowStartDatePicker(false)}
                          style={styles.iosDatePickerButton}
                        >
                          <Text style={[styles.iosDatePickerButtonText, styles.iosDatePickerButtonTextDone]}>
                            Done
                          </Text>
                        </Pressable>
                      </View>
                      <DateTimePicker
                        value={tempStartDate}
                        mode="date"
                        display="spinner"
                        maximumDate={tempEndDate}
                        onChange={(event, selectedDate) => {
                          if (selectedDate) {
                            setTempStartDate(selectedDate);
                          }
                        }}
                        style={styles.iosDatePicker}
                      />
                    </View>
                  </View>
                </Modal>
              )}

              {Platform.OS === 'ios' && showEndDatePicker && (
                <Modal
                  visible={showEndDatePicker}
                  transparent
                  animationType="slide"
                  onRequestClose={() => setShowEndDatePicker(false)}
                >
                  <View style={styles.iosDatePickerOverlay}>
                    <View style={styles.iosDatePickerContent}>
                      <View style={styles.iosDatePickerHeader}>
                        <Pressable
                          onPress={() => setShowEndDatePicker(false)}
                          style={styles.iosDatePickerButton}
                        >
                          <Text style={styles.iosDatePickerButtonText}>Cancel</Text>
                        </Pressable>
                        <Text style={styles.iosDatePickerTitle}>End Date</Text>
                        <Pressable
                          onPress={() => setShowEndDatePicker(false)}
                          style={styles.iosDatePickerButton}
                        >
                          <Text style={[styles.iosDatePickerButtonText, styles.iosDatePickerButtonTextDone]}>
                            Done
                          </Text>
                        </Pressable>
                      </View>
                      <DateTimePicker
                        value={tempEndDate}
                        mode="date"
                        display="spinner"
                        minimumDate={tempStartDate}
                        maximumDate={new Date()}
                        onChange={(event, selectedDate) => {
                          if (selectedDate) {
                            setTempEndDate(selectedDate);
                          }
                        }}
                        style={styles.iosDatePicker}
                      />
                    </View>
                  </View>
                </Modal>
              )}
            </ScrollView>

            <View style={[styles.modalFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <Pressable
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setShowDateModal(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleConfirmDates}
                disabled={isDownloading}
              >
                {isDownloading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalButtonConfirmText}>View Statement</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
  summaryCard: {
    marginHorizontal: 20,
    marginTop: 8,
    padding: 20,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 16,
  },
  accountInfo: {
    marginBottom: 16,
    gap: 4,
  },
  accountLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  accountValue: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  balanceContainer: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    gap: 8,
  },
  balanceLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  balanceValue: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
  },
  downloadButton: {
    marginHorizontal: 20,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: Colors.primary,
  },
  depositButton: {
    marginHorizontal: 20,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: Colors.success,
  },
  downloadButtonPressed: {
    opacity: 0.85,
  },
  downloadButtonDisabled: {
    opacity: 0.6,
  },
  downloadButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  transactionsContainer: {
    marginHorizontal: 20,
    marginTop: 24,
    gap: 12,
  },
  transactionsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  loadingTransactions: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  loadingTransactionsText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  errorContainer: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.error,
    textAlign: 'center',
  },
  errorSubtext: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  emptySubtext: {
    fontSize: 14,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  transactionItem: {
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  transactionInfo: {
    flex: 1,
    gap: 4,
  },
  transactionDescription: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  transactionDate: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  transactionAmounts: {
    alignItems: 'flex-end',
    gap: 4,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  creditAmount: {
    color: '#059669',
  },
  debitAmount: {
    color: Colors.error,
  },
  transactionBalance: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  transactionReference: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalBody: {
    padding: 20,
  },
  datePickerSection: {
    marginBottom: 24,
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.surface,
  },
  dateButtonText: {
    fontSize: 16,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  iosDatePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  iosDatePickerContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  iosDatePickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  iosDatePickerButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  iosDatePickerButtonText: {
    fontSize: 16,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  iosDatePickerButtonTextDone: {
    color: Colors.primary,
    fontWeight: '600',
  },
  iosDatePickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  iosDatePicker: {
    width: '100%',
    height: 200,
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonCancel: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalButtonCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  modalButtonConfirm: {
    backgroundColor: Colors.primary,
  },
  modalButtonConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textInverse,
  },
  pdfModalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  pdfModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  pdfModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  pdfModalCloseButton: {
    padding: 4,
  },
  pdfViewer: {
    flex: 1,
  },
  shareButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  shareButtonText: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  pdfLoadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    gap: 12,
  },
  pdfLoadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
});

