import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, ListRenderItem, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { SearchBar, SegmentedControl, StateView } from '@/components/ui';
import { Colors } from '@/constants/colors';
import { useLoansStore } from '@/store/loansStore';
import { useSessionStore } from '@/store/sessionStore';
import { Loan } from '@/types';
import { formatCurrency } from '@/utils/format';

type TabType = 'all' | 'my';

const openLoan = (loan: Loan) => {
  const loanIdentifier = loan.id || loan.loanId || '';
  if (loanIdentifier) {
    router.push({ pathname: '/(main)/loans/[id]', params: { id: loanIdentifier } });
  }
};

const startRepayment = (item: any) => {
  router.push({
    pathname: '/(main)/payments/record-loan-repayment',
    params: {
      loanNo: item.loanNo,
      customerName: item.customerName || '',
      loanProduct: item.loanProductName || '',
      loanAmount: String(item.loanAmount || ''),
      balance: String(item.balance || ''),
      phoneNo: item.phoneNo || item.phoneNumber || item.customerPhoneNo || '',
      customerNo: item.customerNo || '',
    },
  });
};

const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const LoanRow = memo(function LoanRow({ item }: { item: Loan }) {
    const loan = item as any;
    const balance = Number(loan.balance) || 0;
    const hasBalance = balance > 0;
    const endDate = loan.endDate ? new Date(loan.endDate) : null;
    const validEnd = endDate && !isNaN(endDate.getTime()) && endDate.getFullYear() > 1900 ? endDate : null;
    const isOverdue = hasBalance && validEnd !== null && validEnd.getTime() < Date.now();
    const status = !hasBalance ? 'Cleared' : isOverdue ? 'Overdue' : 'Active';
    const statusStyle = !hasBalance ? styles.statusCleared : isOverdue ? styles.statusOverdue : styles.statusActive;
    const statusTextStyle = !hasBalance
      ? styles.statusClearedText
      : isOverdue
        ? styles.statusOverdueText
        : styles.statusActiveText;

    return (
      <View style={styles.loanCard}>
        <Pressable
          style={({ pressed }) => [styles.loanBody, pressed && styles.loanBodyPressed]}
          onPress={() => openLoan(item)}
        >
          <View style={styles.loanTop}>
            <View style={styles.loanIcon}>
              <Ionicons name="briefcase-outline" size={18} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName} numberOfLines={1}>
                {loan.customerName || 'Unknown customer'}
              </Text>
              <Text style={styles.loanProduct} numberOfLines={1}>
                {loan.loanProductName || 'Loan'} · {loan.loanNo || '—'}
              </Text>
            </View>
            <View style={[styles.statusPill, statusStyle]}>
              <Text style={[styles.statusText, statusTextStyle]}>{status}</Text>
            </View>
          </View>

          <View style={styles.loanStats}>
            <View style={{ flex: 1 }}>
              <Text style={styles.statLabel}>Outstanding</Text>
              <Text style={[styles.statValue, hasBalance && styles.statValueStrong]}>
                {formatCurrency(balance, 'UGX', 0)}
              </Text>
            </View>
            {validEnd ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.statLabel}>Ends</Text>
                <Text style={[styles.statValue, isOverdue && { color: Colors.error }]}>
                  {dateFormatter.format(validEnd)}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>

        {hasBalance ? (
          <Pressable
            style={({ pressed }) => [styles.repayButton, pressed && styles.loanBodyPressed]}
            onPress={() => startRepayment(loan)}
          >
            <Ionicons name="cash-outline" size={17} color={Colors.secondary} />
            <Text style={styles.repayButtonText}>Record repayment</Text>
          </Pressable>
        ) : null}
      </View>
    );
});

const renderLoan: ListRenderItem<Loan> = ({ item }) => <LoanRow item={item} />;
// Include index to ensure uniqueness even if identifiers repeat
const loanKey = (item: Loan, index: number) =>
  `${(item as any).loanNo || item.loanId || item.id || 'loan'}-${index}`;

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

  // Keep typing responsive: filter against a deferred copy of the query.
  const deferredQuery = useDeferredValue(searchQuery);

  const filteredLoans = useMemo(() => {
    const query = deferredQuery.trim().toLowerCase();
    if (!query) {
      return currentLoans;
    }
    return currentLoans.filter((loan: any) =>
      [loan.loanProductName, loan.loanProduct, loan.customerName, loan.customerNo, loan.loanNo, loan.loanId].some(
        (field) => typeof field === 'string' && field.toLowerCase().includes(query),
      ),
    );
  }, [currentLoans, deferredQuery]);

  const handleRefresh = useCallback(() => {
    if (activeTab === 'my' && agentId) {
      fetchLoans(agentId);
    } else if (activeTab === 'all') {
      fetchAllLoans();
    }
  }, [agentId, activeTab, fetchLoans, fetchAllLoans]);

  const totalOutstanding = useMemo(
    () => filteredLoans.reduce((sum, loan: any) => sum + (Number(loan.balance ?? loan.outstandingBalance) || 0), 0),
    [filteredLoans],
  );

  const header = (
    <View style={styles.headerBlock}>
      <SegmentedControl
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'my', label: 'My loans' },
          { value: 'all', label: 'All loans' },
        ]}
      />

      <View style={styles.summaryCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryLabel}>Total outstanding</Text>
          <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {formatCurrency(totalOutstanding, 'UGX', 0)}
          </Text>
        </View>
        <View style={styles.summaryCount}>
          <Text style={styles.summaryCountValue}>{filteredLoans.length}</Text>
          <Text style={styles.summaryCountLabel}>{filteredLoans.length === 1 ? 'loan' : 'loans'}</Text>
        </View>
      </View>

      <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search product, customer or loan no." />
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={filteredLoans}
        keyExtractor={loanKey}
        renderItem={renderLoan}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={currentLoading && currentLoans.length > 0} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
        ListEmptyComponent={
          currentLoading ? (
            <StateView loading message="Loading loans…" />
          ) : error ? (
            <StateView
              tone="error"
              icon="cloud-offline-outline"
              title="Couldn't load loans"
              message={error}
              action={{ label: 'Try again', onPress: handleRefresh }}
            />
          ) : (
            <StateView
              icon={searchQuery ? 'search-outline' : 'briefcase-outline'}
              title={searchQuery ? 'No matches' : 'No loans yet'}
              message={
                searchQuery
                  ? `No loans match "${searchQuery}".`
                  : activeTab === 'all'
                    ? 'No loans found in the system.'
                    : "You don't have any loans yet."
              }
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 10,
    flexGrow: 1,
  },
  headerBlock: {
    gap: 12,
    paddingTop: 4,
    paddingBottom: 4,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 18,
    backgroundColor: Colors.primary,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
  },
  summaryValue: {
    marginTop: 4,
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textInverse,
    letterSpacing: -0.6,
  },
  summaryCount: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  summaryCountValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textInverse,
  },
  summaryCountLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
  },
  loanCard: {
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  loanBody: {
    padding: 14,
    gap: 14,
  },
  loanBodyPressed: {
    backgroundColor: '#F4F7FB',
  },
  loanTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loanIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E6EBF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  loanProduct: {
    marginTop: 2,
    fontSize: 13,
    color: Colors.textTertiary,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusActive: { backgroundColor: Colors.infoLight },
  statusActiveText: { color: Colors.secondary },
  statusOverdue: { backgroundColor: Colors.errorLight },
  statusOverdueText: { color: '#B91C1C' },
  statusCleared: { backgroundColor: Colors.successLight },
  statusClearedText: { color: '#047857' },
  loanStats: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  statValue: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  statValueStrong: {
    fontSize: 17,
    fontWeight: '700',
  },
  repayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: '#F8FAFD',
  },
  repayButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.secondary,
  },
});
