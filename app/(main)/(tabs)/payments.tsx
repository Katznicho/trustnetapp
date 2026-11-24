import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';
import { getLoanRepaymentHistory, getSavingsDepositHistory } from '@/services/customers';
import { useLoansStore } from '@/store/loansStore';
import { usePaymentsStore } from '@/store/paymentsStore';
import { useSessionStore } from '@/store/sessionStore';
import { Deposit } from '@/types';
import { formatCurrency } from '@/utils/format';

type TabType = 'repayments' | 'deposits';

export default function PaymentsScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const [activeTab, setActiveTab] = useState<TabType>('repayments');
  const payments = usePaymentsStore((state) => state.payments);
  const deposits = usePaymentsStore((state) => state.deposits || []);
  const totalCollected = usePaymentsStore((state) => state.totalCollected);
  const totalDeposits = usePaymentsStore((state) => state.totalDeposits || 0);
  const loans = useLoansStore((state) => state.loans);
  const fetchLoans = useLoansStore((state) => state.fetchLoans);
  const [repaymentHistory, setRepaymentHistory] = useState<any[]>([]);
  const [depositHistory, setDepositHistory] = useState<any[]>([]);
  const [isLoadingRepayments, setIsLoadingRepayments] = useState(false);
  const [isLoadingDeposits, setIsLoadingDeposits] = useState(false);
  const [selectedRepayment, setSelectedRepayment] = useState<any | null>(null);
  const [showRepaymentDetails, setShowRepaymentDetails] = useState(false);

  // Fetch loans when component mounts
  useEffect(() => {
    if (agentId) {
      fetchLoans(agentId);
    }
  }, [agentId, fetchLoans]);

  // Fetch repayment history when repayments tab is active
  useEffect(() => {
    if (activeTab === 'repayments' && agentId) {
      fetchRepaymentHistory();
    }
  }, [activeTab, agentId]);

  // Fetch deposit history when deposits tab is active
  useEffect(() => {
    if (activeTab === 'deposits' && agentId) {
      fetchDepositHistory();
    }
  }, [activeTab, agentId]);

  const fetchRepaymentHistory = async () => {
    if (!agentId) {
      return;
    }

    setIsLoadingRepayments(true);

    try {
      const history = await getLoanRepaymentHistory(agentId);

      // Handle different response formats
      let repayments: any[] = [];
      if (Array.isArray(history)) {
        repayments = history;
      } else if (history && typeof history === 'object') {
        // Check if it's an object with an array property
        const keys = Object.keys(history);
        const arrayKey = keys.find(key => Array.isArray(history[key]));
        if (arrayKey) {
          repayments = history[arrayKey];
        } else {
          // Try to convert object values to array
          const values = Object.values(history);
          repayments = values.filter(item => item && typeof item === 'object') as any[];
        }
      }

      
      setRepaymentHistory(repayments);
    } catch (error: any) {
    } finally {
      setIsLoadingRepayments(false);
    }
  };

  useEffect(() => {
  }, []);

  useEffect(() => {
  }, [activeTab, payments, deposits, repaymentHistory, depositHistory, totalCollected, totalDeposits]);

  const fetchDepositHistory = async () => {
    if (!agentId) {
      return;
    }

    setIsLoadingDeposits(true);

    try {
      const history = await getSavingsDepositHistory(agentId);

      // Handle different response formats
      let depositsList: any[] = [];
      if (Array.isArray(history)) {
        depositsList = history;
      } else if (history && typeof history === 'object') {
        // Check if it's an object with an array property
        const keys = Object.keys(history);
        const arrayKey = keys.find(key => Array.isArray(history[key]));
        if (arrayKey) {
          depositsList = history[arrayKey];
        } else {
          // Try to convert object values to array
          const values = Object.values(history);
          depositsList = values.filter(item => item && typeof item === 'object') as any[];
        }
      }

      
      setDepositHistory(depositsList);
    } catch (error: any) {
    } finally {
      setIsLoadingDeposits(false);
    }
  };

  // Use API history if available, otherwise fallback to local store
  const repaymentData = repaymentHistory.length > 0 ? repaymentHistory : payments;
  const depositData = depositHistory.length > 0 ? depositHistory : deposits;
  const currentData = activeTab === 'repayments' ? repaymentData : depositData;
  const currentTotal = activeTab === 'repayments' 
    ? (repaymentHistory.length > 0 
        ? repaymentHistory.reduce((sum, r) => sum + (r.amount || 0), 0)
        : totalCollected)
    : (depositHistory.length > 0
        ? depositHistory.reduce((sum, d) => sum + (d.amount || 0), 0)
        : totalDeposits);

  const groupedData = useMemo(() => {
    if (activeTab === 'repayments') {
      // Use repayment history if available, otherwise use local payments
      const dataToGroup = repaymentHistory.length > 0 ? repaymentHistory : payments;
      return dataToGroup.reduce<Record<string, any[]>>((acc, item) => {
        // API format: prioritize postingDate, then dateTimeSubmitted, local payments use paidAt
        const dateStr = item.postingDate || item.dateTimeSubmitted || item.paidAt || item.repaymentDate || item.date || item.createdAt || new Date().toISOString();
        // Handle invalid dates (like "0001-01-01T00:00:00.0000000")
        let dateKey: string;
        try {
          const date = new Date(dateStr);
          if (isNaN(date.getTime()) || date.getFullYear() < 1900 || dateStr === '0001-01-01T00:00:00.0000000') {
            // Invalid date, use today
            dateKey = new Date().toDateString();
          } else {
            dateKey = date.toDateString();
          }
        } catch {
          dateKey = new Date().toDateString();
        }
        acc[dateKey] = acc[dateKey] ? [...acc[dateKey], item] : [item];
        return acc;
      }, {});
    } else {
      // Use deposit history from API if available, otherwise use local deposits
      const dataToGroup = depositHistory.length > 0 ? depositHistory : deposits;
      return dataToGroup.reduce<Record<string, any[]>>((acc, item) => {
        // API format: prioritize postingDate, then other date fields
        const dateStr = item.postingDate || item.depositedAt || item.depositDate || item.date || item.dateTimeSubmitted || item.createdAt || new Date().toISOString();
        // Handle invalid dates
        let dateKey: string;
        try {
          const date = new Date(dateStr);
          if (isNaN(date.getTime()) || date.getFullYear() < 1900 || dateStr === '0001-01-01T00:00:00.0000000') {
            dateKey = new Date().toDateString();
          } else {
            dateKey = date.toDateString();
          }
        } catch {
          dateKey = new Date().toDateString();
        }
        acc[dateKey] = acc[dateKey] ? [...acc[dateKey], item] : [item];
        return acc;
      }, {});
    }
  }, [activeTab, payments, deposits, repaymentHistory, depositHistory]);

  const sectionData = Object.entries(groupedData)
    .map(([date, items]) => ({
      date,
      items: items.sort((a: any, b: any) => {
        const getRepaymentDate = (item: any) => {
          const dateStr = item.postingDate || item.dateTimeSubmitted || item.paidAt || item.repaymentDate || item.date || item.createdAt || new Date().toISOString();
          const date = new Date(dateStr);
          return (isNaN(date.getTime()) || date.getFullYear() < 1900 || dateStr === '0001-01-01T00:00:00.0000000') ? new Date() : date;
        };
        const getDepositDate = (item: any) => {
          const dateStr = item.postingDate || item.depositedAt || item.depositDate || item.date || item.dateTimeSubmitted || item.createdAt || new Date().toISOString();
          const date = new Date(dateStr);
          return (isNaN(date.getTime()) || date.getFullYear() < 1900 || dateStr === '0001-01-01T00:00:00.0000000') ? new Date() : date;
        };
        const dateA = activeTab === 'repayments' 
          ? getRepaymentDate(a).getTime()
          : getDepositDate(a).getTime();
        const dateB = activeTab === 'repayments'
          ? getRepaymentDate(b).getTime()
          : getDepositDate(b).getTime();
        return dateB - dateA;
      }),
    }))
    .sort(
      (a, b) => {
        const getRepaymentDate = (item: any) => {
          const dateStr = item.postingDate || item.dateTimeSubmitted || item.paidAt || item.repaymentDate || item.date || item.createdAt || new Date().toISOString();
          const date = new Date(dateStr);
          return (isNaN(date.getTime()) || date.getFullYear() < 1900 || dateStr === '0001-01-01T00:00:00.0000000') ? new Date() : date;
        };
        const getDepositDate = (item: any) => {
          const dateStr = item.postingDate || item.depositedAt || item.depositDate || item.date || item.dateTimeSubmitted || item.createdAt || new Date().toISOString();
          const date = new Date(dateStr);
          return (isNaN(date.getTime()) || date.getFullYear() < 1900 || dateStr === '0001-01-01T00:00:00.0000000') ? new Date() : date;
        };
        const dateA = activeTab === 'repayments'
          ? getRepaymentDate(a.items[0]).getTime()
          : getDepositDate(a.items[0]).getTime();
        const dateB = activeTab === 'repayments'
          ? getRepaymentDate(b.items[0]).getTime()
          : getDepositDate(b.items[0]).getTime();
        return dateB - dateA;
      }
    );


  return (
    <View style={styles.container}>
      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <Pressable
          style={[styles.tab, activeTab === 'repayments' && styles.tabActive]}
          onPress={() => setActiveTab('repayments')}
        >
          <Text style={[styles.tabText, activeTab === 'repayments' && styles.tabTextActive]}>
            Repayments
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === 'deposits' && styles.tabActive]}
          onPress={() => setActiveTab('deposits')}
        >
          <Text style={[styles.tabText, activeTab === 'deposits' && styles.tabTextActive]}>
            Deposits
          </Text>
        </Pressable>
      </View>

      <View style={styles.header}>
        <View>
          <Text style={styles.title}>
            {activeTab === 'repayments' ? 'Repayments' : 'Deposits'}
          </Text>
          <Text style={styles.subtitle}>
            Total {activeTab === 'repayments' ? 'collected' : 'deposited'}: {formatCurrency(currentTotal, 'UGX', 0)}
          </Text>
        </View>
        {activeTab === 'deposits' && (
          <Pressable
            style={styles.recordButton}
            onPress={() => router.push('/(main)/payments/record-deposit')}
          >
            <Ionicons name="add-circle-outline" size={20} color={Colors.textInverse} />
            <Text style={styles.recordButtonText}>Record Deposit</Text>
          </Pressable>
        )}
        {activeTab === 'repayments' && (
          <Pressable
            style={styles.recordButton}
            onPress={() => router.push('/(main)/payments/record-repayment')}
          >
            <Ionicons name="add-circle-outline" size={20} color={Colors.textInverse} />
            <Text style={styles.recordButtonText}>Record Repayment</Text>
          </Pressable>
        )}
      </View>

      {((isLoadingRepayments && activeTab === 'repayments') || (isLoadingDeposits && activeTab === 'deposits')) ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>
            Loading {activeTab === 'repayments' ? 'repayment' : 'deposit'} history...
          </Text>
      </View>
      ) : (
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={sectionData}
        keyExtractor={(item) => item.date}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>
              No {activeTab === 'repayments' ? 'repayments' : 'deposits'} logged
            </Text>
            <Text style={styles.emptySubtitle}>
              No {activeTab === 'repayments' ? 'repayments' : 'deposits'} found for this period.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.section}>
            <Text style={styles.sectionDate}>{item.date}</Text>
            {item.items.map((itemData: any, index: number) => {
              // Repayments API format: transactionNo, customerName, loanNo, loanProductName, amount, dateTimeSubmitted
              // Deposits API format: (to be determined from response, but similar structure expected)
              const name = activeTab === 'repayments'
                ? itemData.customerName || itemData.clientName || itemData.name || 'N/A'
                : itemData.customerName || itemData.clientName || (itemData as Deposit).clientName || (itemData as Deposit).customerName || 'N/A';
              const reference = activeTab === 'repayments'
                ? itemData.transactionNo || itemData.reference || itemData.referenceNumber || itemData.repaymentReference || '—'
                : itemData.transactionNo || itemData.reference || itemData.referenceNumber || (itemData as Deposit).reference || (itemData as Deposit).referenceNumber || '—';
              const amount = activeTab === 'repayments'
                ? itemData.amount || parseFloat(itemData.repaymentAmount) || 0
                : itemData.amount || (itemData as Deposit).amount || 0;
              const key = activeTab === 'repayments'
                ? itemData.transactionNo || itemData.id || itemData.repaymentId || `repayment-${index}`
                : itemData.transactionNo || itemData.id || itemData.depositId || `deposit-${index}`;
              
              return (
                <View key={key} style={styles.paymentCardContainer}>
                  <Pressable
                    style={styles.paymentCard}
                    onPress={() => {
                      if (activeTab === 'repayments') {
                        setSelectedRepayment(itemData);
                        setShowRepaymentDetails(true);
                      }
                    }}
                  >
                  <View style={styles.cardHeader}>
                    <Text style={styles.clientName}>
                      {name || 'N/A'}
                    </Text>
                    <Text style={styles.amount}>
                        {formatCurrency(amount, 'UGX', 0)}
                    </Text>
                  </View>
                  <View style={styles.cardMeta}>
                      <Text style={styles.metaLabel}>
                        {activeTab === 'repayments' ? 'Transaction No' : 'Reference'}
                      </Text>
                    <Text style={styles.metaValue}>
                      {reference || '—'}
                    </Text>
                  </View>
                    {activeTab === 'repayments' && (itemData.loanProductName || itemData.loanProduct) && (
                      <View style={styles.cardMeta}>
                        <Text style={styles.metaLabel}>Loan Product</Text>
                        <Text style={styles.metaValue}>
                          {itemData.loanProductName || itemData.loanProduct}
                        </Text>
                      </View>
                    )}
                    {activeTab === 'repayments' && itemData.loanNo && (
                      <View style={styles.cardMeta}>
                        <Text style={styles.metaLabel}>Loan No</Text>
                        <Text style={styles.metaValue}>
                          {itemData.loanNo}
                        </Text>
                      </View>
                    )}
                    {(itemData.postingDate || itemData.dateTimeSubmitted || itemData.date) && (
                      <View style={styles.cardMeta}>
                        <Text style={styles.metaLabel}>Posting Date</Text>
                        <Text style={styles.metaValue}>
                          {(() => {
                            const dateStr = itemData.postingDate || itemData.dateTimeSubmitted || itemData.date;
                            if (!dateStr || dateStr === '0001-01-01T00:00:00.0000000') return '—';
                            try {
                              const date = new Date(dateStr);
                              if (isNaN(date.getTime())) return '—';
                              return date.toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              });
                            } catch {
                              return '—';
                            }
                          })()}
                        </Text>
                      </View>
                    )}
                    {activeTab === 'deposits' && itemData.customerNo && (
                      <View style={styles.cardMeta}>
                        <Text style={styles.metaLabel}>Customer No</Text>
                        <Text style={styles.metaValue}>
                          {itemData.customerNo}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      />
      )}

      {/* Repayment Details Modal */}
      <Modal
        visible={showRepaymentDetails}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowRepaymentDetails(false);
          setSelectedRepayment(null);
        }}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Repayment Details</Text>
            <Pressable
              style={styles.modalCloseButton}
              onPress={() => {
                setShowRepaymentDetails(false);
                setSelectedRepayment(null);
              }}
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {selectedRepayment && (
            <ScrollView style={styles.modalContent} contentContainerStyle={styles.modalContentContainer}>
              <View style={styles.detailCard}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Customer Name</Text>
                  <Text style={styles.detailValue}>
                    {selectedRepayment.customerName || selectedRepayment.clientName || 'N/A'}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Transaction No</Text>
                  <Text style={styles.detailValue}>
                    {selectedRepayment.transactionNo || selectedRepayment.reference || '—'}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Amount</Text>
                  <Text style={[styles.detailValue, styles.detailAmount]}>
                    {formatCurrency(selectedRepayment.amount || 0, 'UGX', 0)}
                  </Text>
                </View>

                {selectedRepayment.loanNo && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Loan No</Text>
                    <Text style={styles.detailValue}>{selectedRepayment.loanNo}</Text>
                  </View>
                )}

                {(selectedRepayment.loanProductName || selectedRepayment.loanProduct) && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Loan Product</Text>
                    <Text style={styles.detailValue}>
                      {selectedRepayment.loanProductName || selectedRepayment.loanProduct}
                    </Text>
                  </View>
                )}

                {selectedRepayment.customerNo && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Customer No</Text>
                    <Text style={styles.detailValue}>{selectedRepayment.customerNo}</Text>
                  </View>
                )}

                {(selectedRepayment.postingDate || selectedRepayment.dateTimeSubmitted || selectedRepayment.date) && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Posting Date</Text>
                    <Text style={styles.detailValue}>
                      {(() => {
                        const dateStr = selectedRepayment.postingDate || selectedRepayment.dateTimeSubmitted || selectedRepayment.date;
                        if (!dateStr || dateStr === '0001-01-01T00:00:00.0000000') return '—';
                        try {
                          const date = new Date(dateStr);
                          if (isNaN(date.getTime())) return '—';
                          return date.toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          });
                        } catch {
                          return '—';
                        }
                      })()}
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          )}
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
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.textInverse,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  recordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  recordButtonText: {
    color: Colors.textInverse,
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 80,
  },
  emptyState: {
    marginTop: 80,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  section: {
    marginBottom: 24,
    gap: 12,
  },
  sectionDate: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  paymentCardContainer: {
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  paymentCard: {
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.secondary,
  },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaLabel: {
    fontSize: 12,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
  },
  metaValue: {
    fontSize: 14,
    color: Colors.textPrimary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.textSecondary,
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
  modalContent: {
    flex: 1,
  },
  modalContentContainer: {
    padding: 20,
    gap: 20,
  },
  detailCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    gap: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
  detailAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },
});

