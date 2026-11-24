import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { useClientsStore } from '@/store/clientsStore';
import { getCustomerLoans } from '@/services/customers';
import { Loan } from '@/types';
import { formatCurrency } from '@/utils/format';

export default function ClientLoansScreen() {
  const { id: clientId } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const clients = useClientsStore((state) => state.clients);
  const [clientLoans, setClientLoans] = useState<Loan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const client = clients.find((c) => c.id === clientId);

  useEffect(() => {
    if (client) {
      navigation.setOptions({
        title: `${client.name}'s Loans`,
      });
    }
  }, [client, navigation]);

  const fetchClientLoans = async () => {
    if (!client?.customerNo) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const loans = await getCustomerLoans(client.customerNo);
      setClientLoans(loans);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch customer loans');
      setClientLoans([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClientLoans();
  }, [client?.customerNo]);

  const handleRefresh = () => {
    fetchClientLoans();
  };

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

  const handleRepayment = (loan: Loan) => {
    const loanNo = (loan as any).loanNo || loan.id || loan.loanId || '';
    const outstanding =
      (loan as any).balance ?? loan.outstandingBalance ?? 0;
    router.push({
      pathname: '/(main)/clients/[id]/repay',
      params: {
        id: clientId,
        loanId: loanNo,
        loanNo,
        loanProduct: (loan as any).loanProductName || loan.loanProduct || '',
        outstandingBalance: String(outstanding),
      },
    });
  };

  if (isLoading && clientLoans.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading loans...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={clientLoans}
        keyExtractor={(item) => item.id || item.loanId || `loan-${Date.now()}`}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={handleRefresh} tintColor={Colors.primary} />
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
                <Text style={styles.emptyTitle}>No loans found</Text>
                <Text style={styles.emptySubtitle}>
                  This client doesn't have any active loans yet.
                </Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              styles.loanCard,
              pressed && styles.loanCardPressed,
            ]}
            onPress={() => handleLoanPress(item)}
          >
            <View style={styles.loanHeader}>
              <View style={styles.loanInfo}>
                <Text style={styles.loanProduct}>{item.loanProduct || 'Loan'}</Text>
                <Text style={styles.loanId}>Loan ID: {item.loanId || item.id}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
            </View>

            <View style={styles.loanDetails}>
              <View style={styles.loanDetailRow}>
                <Text style={styles.loanLabel}>Loan Amount</Text>
                <Text style={styles.loanValue}>
                  {formatCurrency(item.loanAmount || 0, 'UGX', 0)}
                </Text>
              </View>
              <View style={styles.loanDetailRow}>
                <Text style={styles.loanLabel}>Outstanding Balance</Text>
                <Text style={[styles.loanValue, styles.outstandingBalance]}>
                  {formatCurrency(item.outstandingBalance || 0, 'UGX', 0)}
                </Text>
              </View>
              {item.dueDate && (
                <View style={styles.loanDetailRow}>
                  <Text style={styles.loanLabel}>Due Date</Text>
                  <Text style={styles.loanValue}>
                    {new Date(item.dueDate).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
              )}
            </View>

            <Pressable
              style={styles.repayButton}
              onPress={() => handleRepayment(item)}
            >
              <Ionicons name="card" size={16} color={Colors.textInverse} />
              <Text style={styles.repayButtonText}>Make Repayment</Text>
            </Pressable>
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
  loanId: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  loanDetails: {
    gap: 8,
    marginBottom: 16,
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
  repayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  repayButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textInverse,
  },
});


