import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';
import { getApprovedRegistrations, Registration } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';
import { Ionicons } from '@expo/vector-icons';
import { TextInput } from 'react-native';

export default function ApprovedRegistrationsScreen() {
  const insets = useSafeAreaInsets();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';

  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadRegistrations();
  }, [agentId]);

  const loadRegistrations = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getApprovedRegistrations(agentId);
      setRegistrations(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load approved registrations');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  // Filter registrations based on search query
  const filteredRegistrations = useMemo(() => {
    if (!searchQuery.trim()) {
      return registrations;
    }
    const query = searchQuery.toLowerCase();
    return registrations.filter(
      (reg) =>
        reg.customerName?.toLowerCase().includes(query) ||
        reg.registrationNo?.toLowerCase().includes(query) ||
        reg.phoneNo?.includes(query) ||
        reg.email?.toLowerCase().includes(query) ||
        reg.customerNo?.toLowerCase().includes(query) ||
        reg.identificationNo?.toLowerCase().includes(query)
    );
  }, [registrations, searchQuery]);

  if (isLoading && registrations.length === 0) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: Math.max(insets.top, 20) }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading approved registrations...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 20) }]}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={filteredRegistrations}
        keyExtractor={(item, index) => item.registrationNo || `registration-${index}`}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={loadRegistrations} tintColor={Colors.primary} />
        }
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={styles.title}>Approved Registrations</Text>
              <Text style={styles.subtitle}>
                {filteredRegistrations.length} of {registrations.length} registration{registrations.length !== 1 ? 's' : ''}
              </Text>
            </View>
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name, phone, email, or registration number..."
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
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>
              {searchQuery ? 'No matching registrations' : 'No approved registrations'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery
                ? 'Try adjusting your search criteria.'
                : error || 'Approved customer registrations will appear here.'}
            </Text>
            {error && (
              <Pressable style={styles.retryButton} onPress={loadRegistrations}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              styles.registrationCard,
              pressed && styles.registrationCardPressed,
            ]}
            onPress={() => {
              // Navigate to registration details if needed
              // router.push(`/(main)/registrations/${item.registrationNo}`);
            }}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <Text style={styles.registrationNo}>
                  {item.registrationNo || 'N/A'}
                </Text>
                <Text style={styles.customerName}>
                  {item.customerName || item.customerNo || 'Unknown Customer'}
                </Text>
              </View>
              {item.status && (
                <View style={[styles.statusBadge, styles.approvedBadge]}>
                  <Text style={[styles.statusText, styles.approvedText]}>Approved</Text>
                </View>
              )}
            </View>

            <View style={styles.cardDetails}>
              {item.phoneNo && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Phone:</Text>
                  <Text style={styles.detailValue}>{item.phoneNo}</Text>
                </View>
              )}
              {item.email && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Email:</Text>
                  <Text style={styles.detailValue}>{item.email}</Text>
                </View>
              )}
              {item.approvedDate && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Approved:</Text>
                  <Text style={styles.detailValue}>{formatDate(item.approvedDate)}</Text>
                </View>
              )}
              {item.submittedDate && !item.approvedDate && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Submitted:</Text>
                  <Text style={styles.detailValue}>{formatDate(item.submittedDate)}</Text>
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
    paddingHorizontal: 20,
    paddingBottom: 80,
  },
  header: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 4,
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
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  emptyState: {
    marginTop: 80,
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  emptySubtext: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  retryButtonText: {
    color: Colors.textInverse,
    fontSize: 14,
    fontWeight: '600',
  },
  registrationCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  registrationCardPressed: {
    opacity: 0.7,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flex: 1,
    gap: 4,
  },
  registrationNo: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.infoLight,
  },
  approvedBadge: {
    backgroundColor: '#D1FAE5',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.secondary,
    textTransform: 'uppercase',
  },
  approvedText: {
    color: '#059669',
  },
  cardDetails: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: Colors.textTertiary,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
});

