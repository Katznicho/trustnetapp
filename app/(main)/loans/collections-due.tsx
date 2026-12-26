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
import { getAgentCollectionsDue } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';
import { CollectionDue } from '@/types';
import { formatCurrency } from '@/utils/format';

const formatDate = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Whole days between the due date and today (0 = due today) */
const daysLate = (value?: string) => {
  if (!value) return 0;
  const due = new Date(value);
  if (Number.isNaN(due.getTime())) return 0;
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - due.getTime()) / 86_400_000));
};

/**
 * The clients behind the dashboard's "Collections due" card: each instalment due on
 * this agent's loans, with the client's name, the amount and the due date.
 */
export default function CollectionsDueScreen() {
  const agentId = useSessionStore((state) => state.agent?.id ?? '');

  const [collections, setCollections] = useState<CollectionDue[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadCollections = useCallback(async () => {
    if (!agentId) return;
    setIsLoading(true);
    setError(null);
    try {
      setCollections(await getAgentCollectionsDue(agentId));
    } catch (err: any) {
      setError(err.message || 'Failed to load collections due');
    } finally {
      setIsLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return collections;
    return collections.filter(
      (c: any) =>
        c.customerName?.toLowerCase().includes(query) ||
        c.customerNo?.toLowerCase().includes(query) ||
        c.loanNo?.toLowerCase().includes(query) ||
        c.loanProductName?.toLowerCase().includes(query)
    );
  }, [collections, searchQuery]);

  const total = filtered.reduce((sum, c: any) => sum + (Number(c.instalment) || 0), 0);

  const openLoan = (item: any) => {
    if (!item.loanNo) return;
    router.push({ pathname: '/(main)/loans/[id]', params: { id: String(item.loanNo) } });
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Collections due</Text>
          <Text style={styles.summaryValue}>{filtered.length}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total due</Text>
          <Text style={[styles.summaryValue, styles.amountDue]}>{formatCurrency(total, 'UGX', 0)}</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by client, loan number..."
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
        data={filtered}
        keyExtractor={(item: any, index) => `${item.loanNo ?? 'collection'}-${item.dueDate ?? ''}-${index}`}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadCollections} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
              <>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.emptySubtitle}>Loading collections due…</Text>
              </>
            ) : error ? (
              <>
                <Ionicons name="alert-circle-outline" size={64} color={Colors.error} />
                <Text style={styles.emptyTitle}>Error loading collections</Text>
                <Text style={styles.emptySubtitle}>{error}</Text>
                <Pressable style={styles.retryButton} onPress={loadCollections}>
                  <Text style={styles.retryButtonText}>Retry</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={64} color={Colors.textTertiary} />
                <Text style={styles.emptyTitle}>
                  {searchQuery ? 'No matching collections' : 'No collections due'}
                </Text>
                <Text style={styles.emptySubtitle}>Instalments due on your clients&apos; loans will appear here.</Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }: { item: any }) => {
          const late = daysLate(item.dueDate);
          return (
            <Pressable
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              onPress={() => openLoan(item)}
            >
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{item.customerName?.trim() || item.customerNo || 'Unknown client'}</Text>
                  <Text style={styles.meta}>
                    {[item.loanProductName, item.loanNo].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
              </View>

              <View style={styles.cardFooter}>
                <View>
                  <Text style={styles.label}>Amount due</Text>
                  <Text style={styles.amount}>{formatCurrency(Number(item.instalment) || 0, 'UGX', 0)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.label}>Due {formatDate(item.dueDate)}</Text>
                  <View style={[styles.badge, late > 0 ? styles.badgeLate : styles.badgeToday]}>
                    <Text style={[styles.badgeText, late > 0 ? styles.badgeTextLate : styles.badgeTextToday]}>
                      {late > 0 ? `${late} day${late === 1 ? '' : 's'} late` : 'Due today'}
                    </Text>
                  </View>
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  summaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    margin: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  summaryItem: { alignItems: 'center', gap: 4 },
  summaryLabel: { fontSize: 12, color: Colors.textTertiary, textTransform: 'uppercase' },
  summaryValue: { fontSize: 18, fontWeight: '700', color: Colors.primary },
  amountDue: { color: Colors.error },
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
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textPrimary, padding: 0 },
  clearButton: { marginLeft: 8, padding: 4 },
  listContent: { padding: 16, paddingTop: 0, paddingBottom: 80 },
  emptyState: { marginTop: 80, alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.primary },
  emptySubtitle: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', paddingHorizontal: 24 },
  retryButton: { marginTop: 16, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, backgroundColor: Colors.primary },
  retryButtonText: { color: Colors.textInverse, fontSize: 14, fontWeight: '600' },
  card: {
    marginBottom: 12,
    padding: 16,
    gap: 12,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  cardPressed: { opacity: 0.7 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  customerName: { fontSize: 16, fontWeight: '700', color: Colors.primary, marginBottom: 2 },
  meta: { fontSize: 12, color: Colors.textTertiary },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  label: { fontSize: 12, color: Colors.textSecondary, marginBottom: 4 },
  amount: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeToday: { backgroundColor: Colors.infoLight },
  badgeLate: { backgroundColor: Colors.errorLight },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextToday: { color: Colors.secondary },
  badgeTextLate: { color: Colors.error },
});
