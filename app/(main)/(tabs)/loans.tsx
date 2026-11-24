import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors } from '@/constants/colors';
import { useClientsStore } from '@/store/clientsStore';
import { useLoansStore } from '@/store/loansStore';
import { useSessionStore } from '@/store/sessionStore';
import { Loan } from '@/types';
import { formatCurrency } from '@/utils/format';

type TabType = 'all' | 'my';

export default function LoansScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const [activeTab, setActiveTab] = useState<TabType>('my');
  const loans = useLoansStore((state) => state.loans);
  const allLoans = useLoansStore((state) => state.allLoans);
  const isLoading = useLoansStore((state) => state.isLoading);
  const isLoadingAll = useLoansStore((state) => state.isLoadingAll);
  const error = useLoansStore((state) => state.error);
  const fetchLoans = useLoansStore((state) => state.fetchLoans);
  const fetchAllLoans = useLoansStore((state) => state.fetchAllLoans);
  const clients = useClientsStore((state) => state.clients);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (activeTab === 'my' && agentId) {
      fetchLoans(agentId);
    } else if (activeTab === 'all') {
      fetchAllLoans();
    }
  }, [agentId, activeTab, fetchLoans, fetchAllLoans]);

  const currentLoans = activeTab === 'all' ? allLoans : loans;
  const currentLoading = activeTab === 'all' ? isLoadingAll : isLoading;

  const filteredLoans = useMemo(() => {
    if (!searchQuery.trim()) {
      return currentLoans;
    }
    const query = searchQuery.toLowerCase();
    return currentLoans.filter(
      (loan) =>
        loan.loanProduct?.toLowerCase().includes(query) ||
        loan.customerName?.toLowerCase().includes(query) ||
        loan.customerNo?.toLowerCase().includes(query) ||
        loan.loanId?.toLowerCase().includes(query)
    );
  }, [currentLoans, searchQuery]);

  const handleRefresh = useCallback(() => {
    if (activeTab === 'my' && agentId) {
      fetchLoans(agentId);
    } else if (activeTab === 'all') {
      fetchAllLoans();
    }
  }, [agentId, activeTab, fetchLoans, fetchAllLoans]);

  const handleLoanPress = (loan: Loan) => {
    // Navigate to loan details screen
    const loanIdentifier = loan.id || loan.loanId || '';
    if (loanIdentifier) {
      router.push({
        pathname: '/(main)/loans/[id]',
        params: {
          id: loanIdentifier,
        },
      });
    }
  };

  const getTotalOutstanding = () => {
    return filteredLoans.reduce((sum, loan) => sum + (loan.outstandingBalance || 0), 0);
  };

  return (
    <View style={styles.container}>
      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <Pressable
          style={[styles.tab, activeTab === 'all' && styles.tabActive]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
            All Loans
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === 'my' && styles.tabActive]}
          onPress={() => setActiveTab('my')}
        >
          <Text style={[styles.tabText, activeTab === 'my' && styles.tabTextActive]}>
            My Loans
          </Text>
        </Pressable>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Outstanding</Text>
            <Text style={[styles.summaryValue, styles.outstandingValue]}>
              {formatCurrency(getTotalOutstanding(), 'UGX', 0)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search loans by product, customer, or loan ID..."
          placeholderTextColor={Colors.textTertiary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} style={styles.clearButton}>
            <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
          </Pressable>
        )}
      </View>

      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={filteredLoans}
        keyExtractor={(item, index) => {
          const loanNo = (item as any).loanNo;
          const loanId = item.loanId;
          const id = item.id;
          // Always include index to ensure uniqueness even if loanNo/loanId/id are duplicate
          return `${loanNo || loanId || id || 'loan'}-${index}`;
        }}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={currentLoading} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {currentLoading ? (
              <ActivityIndicator size="large" color={Colors.primary} />
            ) : error ? (
              <>
                <Ionicons name="alert-circle-outline" size={64} color={Colors.error} />
                <Text style={styles.emptyTitle}>Error loading loans</Text>
                <Text style={styles.emptySubtitle}>{error}</Text>
                <Pressable style={styles.retryButton} onPress={handleRefresh}>
                  <Text style={styles.retryButtonText}>Retry</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Ionicons name="document-text-outline" size={64} color={Colors.textTertiary} />
                <Text style={styles.emptyTitle}>No loans found</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery
                    ? 'No loans match your search criteria.'
                    : activeTab === 'all'
                    ? 'No loans found in the system.'
                    : "You don't have any loans yet."}
                </Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.loanCardContainer}>
            <Pressable
              style={({ pressed }) => [
                styles.loanCard,
                pressed && styles.loanCardPressed,
              ]}
              onPress={() => handleLoanPress(item)}
            >
              <View style={styles.loanHeader}>
                <View style={styles.loanInfo}>
                  <Text style={styles.loanProduct}>{(item as any).loanProductName}</Text>
                  <Text style={styles.customerName}>{(item as any).customerName}</Text>
                  <Text style={styles.loanId}>Loan No: {(item as any).loanNo}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
              </View>

              <View style={styles.loanDetails}>
                <View style={styles.loanDetailRow}>
                  <Text style={styles.loanLabel}>Outstanding Balance</Text>
                  <Text style={[styles.loanValue, styles.outstandingBalance]}>
                    {formatCurrency(Number((item as any).balance) || 0, 'UGX', 0)}
                  </Text>
                </View>
                {(item as any).endDate && (
                  <View style={styles.loanDetailRow}>
                    <Text style={styles.loanLabel}>End Date</Text>
                    <Text style={styles.loanValue}>
                      {new Date((item as any).endDate).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>
            {(() => {
              const balance = (item as any).balance;
              const hasBalance = balance != null && Number(balance) > 0;
              return hasBalance ? (
                <Pressable
                  style={styles.createRepaymentButton}
                  onPress={() => {
                    router.push({
                      pathname: '/(main)/payments/record-loan-repayment',
                      params: {
                        loanNo: (item as any).loanNo,
                        customerName: (item as any).customerName || '',
                        loanProduct: (item as any).loanProductName || '',
                        loanAmount: String((item as any).loanAmount || ''),
                        balance: String((item as any).balance || ''),
                        phoneNo: (item as any).phoneNo || (item as any).phoneNumber || (item as any).customerPhoneNo || '',
                        customerNo: (item as any).customerNo || '',
                      },
                    });
                  }}
                >
                  <Ionicons name="cash-outline" size={18} color={Colors.primary} />
                  <Text style={styles.createRepaymentButtonText}>Create Loan Repayment</Text>
                </Pressable>
              ) : null;
            })()}
          </View>
        )}
      />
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
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: Colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.textInverse,
  },
  summaryCard: {
    margin: 16,
    marginBottom: 12,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
    gap: 4,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: Colors.borderLight,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  outstandingValue: {
    color: Colors.error,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    padding: 0,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  listContent: {
    padding: 16,
    paddingBottom: 80,
    gap: 12,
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
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  retryButtonText: {
    color: Colors.textInverse,
    fontSize: 14,
    fontWeight: '600',
  },
  loanCardContainer: {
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
  loanCard: {
    padding: 16,
  },
  loanCardPressed: {
    opacity: 0.7,
    backgroundColor: Colors.borderLight,
  },
  loanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  loanInfo: {
    flex: 1,
  },
  loanProduct: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 4,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  loanId: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  loanDetails: {
    gap: 8,
  },
  loanDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  loanLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  loanValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  outstandingBalance: {
    color: Colors.error,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: Colors.infoLight,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  createRepaymentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  createRepaymentButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
});


