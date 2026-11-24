import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { usePaymentsStore } from '@/store/paymentsStore';
import { Deposit, Payment } from '@/types';
import { formatCurrency } from '@/utils/format';

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const payments = usePaymentsStore((state) => state.payments);
  const deposits = usePaymentsStore((state) => state.deposits || []);
  const [searchQuery, setSearchQuery] = useState('');

  // Combine all transactions and sort by date
  const allTransactions = useMemo(() => {
    const paymentTransactions = payments.map((payment) => ({
      id: payment.id,
      type: 'repayment' as const,
      clientName: payment.clientName,
      amount: payment.amount,
      reference: payment.reference,
      date: payment.paidAt,
      timestamp: new Date(payment.paidAt).getTime(),
    }));

    const depositTransactions = deposits.map((deposit) => ({
      id: deposit.id,
      type: 'deposit' as const,
      clientName: deposit.clientName || deposit.customerName || 'Unknown',
      amount: deposit.amount,
      reference: deposit.reference || deposit.referenceNumber,
      date: deposit.depositedAt,
      timestamp: new Date(deposit.depositedAt).getTime(),
    }));

    return [...paymentTransactions, ...depositTransactions].sort(
      (a, b) => b.timestamp - a.timestamp
    );
  }, [payments, deposits]);

  // Group transactions by date
  const groupedTransactions = useMemo(() => {
    return allTransactions.reduce<Record<string, typeof allTransactions>>((acc, transaction) => {
      const dateKey = new Date(transaction.date).toDateString();
      if (!acc[dateKey]) {
        acc[dateKey] = [];
      }
      acc[dateKey].push(transaction);
      return acc;
    }, {});
  }, [allTransactions]);

  // Filter transactions based on search query
  const filteredTransactions = useMemo(() => {
    if (!searchQuery.trim()) {
      return allTransactions;
    }
    const query = searchQuery.toLowerCase();
    return allTransactions.filter(
      (txn) =>
        txn.clientName?.toLowerCase().includes(query) ||
        txn.reference?.toLowerCase().includes(query) ||
        txn.amount.toString().includes(query)
    );
  }, [allTransactions, searchQuery]);

  // Group filtered transactions by date
  const filteredGroupedTransactions = useMemo(() => {
    return filteredTransactions.reduce<Record<string, typeof filteredTransactions>>((acc, transaction) => {
      const dateKey = new Date(transaction.date).toDateString();
      if (!acc[dateKey]) {
        acc[dateKey] = [];
      }
      acc[dateKey].push(transaction);
      return acc;
    }, {});
  }, [filteredTransactions]);

  const sectionData = Object.entries(filteredGroupedTransactions)
    .map(([date, items]) => ({
      date,
      items: items.sort((a, b) => b.timestamp - a.timestamp),
    }))
    .sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return dateB - dateA;
    });

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 20) }]}>
      <View style={styles.header}>
        <Text style={styles.title}>All Transactions</Text>
        <Text style={styles.subtitle}>
          {filteredTransactions.length} of {allTransactions.length} transaction{allTransactions.length !== 1 ? 's' : ''}
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by client name, reference, or amount..."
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
        data={sectionData}
        keyExtractor={(item) => item.date}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No transactions found</Text>
            <Text style={styles.emptySubtitle}>
              Transactions will appear here once you record payments or deposits.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.section}>
            <Text style={styles.sectionDate}>{item.date}</Text>
            {item.items.map((transaction) => (
              <View key={transaction.id} style={styles.transactionCard}>
                <View style={styles.transactionHeader}>
                  <View style={styles.transactionInfo}>
                    <Text style={styles.clientName}>{transaction.clientName}</Text>
                    <View style={styles.transactionMeta}>
                      <View
                        style={[
                          styles.typeBadge,
                          transaction.type === 'deposit'
                            ? styles.depositBadge
                            : styles.repaymentBadge,
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeText,
                            transaction.type === 'deposit'
                              ? styles.depositText
                              : styles.repaymentText,
                          ]}
                        >
                          {transaction.type === 'deposit' ? 'Deposit' : 'Repayment'}
                        </Text>
                      </View>
                      {transaction.reference && (
                        <Text style={styles.reference}>Ref: {transaction.reference}</Text>
                      )}
                    </View>
                  </View>
                  <Text style={styles.amount}>
                    {formatCurrency(transaction.amount, 'UGX', 0)}
                  </Text>
                </View>
                <Text style={styles.date}>
                  {new Date(transaction.date).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            ))}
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
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surface,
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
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
    paddingHorizontal: 20,
    paddingBottom: 80,
    paddingTop: 16,
  },
  emptyState: {
    marginTop: 80,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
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
    marginBottom: 4,
  },
  transactionCard: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 8,
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  transactionInfo: {
    flex: 1,
    gap: 8,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  transactionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  depositBadge: {
    backgroundColor: '#D1FAE5',
  },
  repaymentBadge: {
    backgroundColor: '#FEE2E2',
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  depositText: {
    color: '#059669',
  },
  repaymentText: {
    color: '#DC2626',
  },
  reference: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },
  date: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
});

