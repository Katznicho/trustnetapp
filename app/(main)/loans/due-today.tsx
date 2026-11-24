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
import { getAgentLoansDueToday } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';
import { Loan } from '@/types';
import { formatCurrency } from '@/utils/format';

export default function LoansDueTodayScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';

  const [loans, setLoans] = useState<Loan[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadLoans = useCallback(async () => {
    if (!agentId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getAgentLoansDueToday(agentId);
      console.log('=== Loans Due Today - Raw API Response ===');
      console.log(JSON.stringify(data, null, 2));
      setLoans(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load loans due today');
      setLoans([]);
    } finally {
      setIsLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    if (agentId) {
      loadLoans();
    }
  }, [agentId, loadLoans]);

  const filteredLoans = useMemo(() => {
    if (!searchQuery.trim()) {
      return loans;
    }
    const query = searchQuery.toLowerCase();
    return loans.filter((loan: any) => {
      return (
        loan.loanProductName?.toLowerCase().includes(query) ||
        loan.loanProduct?.toLowerCase().includes(query) ||
        loan.customerName?.toLowerCase().includes(query) ||
        loan.customerNo?.toLowerCase().includes(query) ||
        loan.loanNo?.toLowerCase().includes(query)
      );
    });
  }, [loans, searchQuery]);

  const getTotalOutstanding = () => {
    return filteredLoans.reduce((sum, loan: any) => sum + (Number(loan.balance) || 0), 0);
  };

  const handleLoanPress = (loan: any) => {
    const loanIdentifier = loan.id || loan.loanId || loan.loanNo || '';
    if (!loanIdentifier) return;
    router.push({
      pathname: '/(main)/loans/[id]',
      params: { id: String(loanIdentifier) },
    });
  };

  const handleRefresh = () => {
    loadLoans();
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Loans Due Today</Text>
            <Text style={styles.summaryValue}>{filteredLoans.length}</Text>
          </View>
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
          placeholder="Search by product, customer, loan ID..."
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
        keyExtractor={(item: any, index) => {
          const loanNo = item.loanNo;
          const loanId = item.loanId;
          const id = item.id;
          return `${loanNo || loanId || id || 'loan-due-today'}-${index}`;
        }}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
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
                <Text style={styles.emptyTitle}>No loans due today</Text>
                <Text style={styles.emptySubtitle}>
                  Loans that are due today will appear here.
                </Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }: { item: any }) => (
          <Pressable
            style={({ pressed }) => [
              styles.loanCard,
              pressed && styles.loanCardPressed,
            ]}
            onPress={() => handleLoanPress(item)}
          >
            <View style={styles.loanHeader}>
              <View style={styles.loanInfo}>
                <Text style={styles.loanProduct}>{item.loanProductName || item.loanProduct}</Text>
                <Text style={styles.customerName}>{item.customerName}</Text>
                <Text style={styles.loanId}>Loan No: {item.loanNo}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
            </View>

            <View style={styles.loanDetails}>
              <View style={styles.loanDetailRow}>
                <Text style={styles.loanLabel}>Outstanding Balance</Text>
                <Text style={[styles.loanValue, styles.outstandingBalance]}>
                  {formatCurrency(Number(item.balance) || 0, 'UGX', 0)}
                </Text>
              </View>
              {item.endDate && (
                <View style={styles.loanDetailRow}>
                  <Text style={styles.loanLabel}>End Date</Text>
                  <Text style={styles.loanValue}>
                    {new Date(item.endDate).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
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
  loanCard: {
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
});

