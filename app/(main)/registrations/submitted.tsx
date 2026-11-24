import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';
import {
    getSubmittedRegistrations,
    receiveCustomerRegistrationFee,
    Registration,
} from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';

export default function SubmittedRegistrationsScreen() {
  const insets = useSafeAreaInsets();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';

  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isReceivingFee, setIsReceivingFee] = useState<string | null>(null);

  useEffect(() => {
    loadRegistrations();
  }, [agentId]);

  const loadRegistrations = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getSubmittedRegistrations(agentId);
      
      
      setRegistrations(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load submitted registrations');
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

  const handleReceiveFee = async (registration: Registration) => {
    if (!registration.registrationNo) {
      Alert.alert('Error', 'Registration number is missing');
      return;
    }

    Alert.alert(
      'Confirm',
      'Receive registration fee?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              setIsReceivingFee(registration.registrationNo || null);
              await receiveCustomerRegistrationFee(registration.registrationNo!);
              
              Alert.alert('Success', 'Fee received successfully', [
                {
                  text: 'OK',
                  onPress: () => {
                    loadRegistrations();
                  },
                },
              ]);
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to receive fee');
            } finally {
              setIsReceivingFee(null);
            }
          },
        },
      ]
    );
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
        <Text style={styles.loadingText}>Loading submitted registrations...</Text>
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
              <Text style={styles.title}>Submitted Registrations</Text>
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
              {searchQuery ? 'No matching registrations' : 'No submitted registrations'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery
                ? 'Try adjusting your search criteria.'
                : error || 'Submitted customer registrations will appear here.'}
            </Text>
            {error && (
              <Pressable style={styles.retryButton} onPress={loadRegistrations}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.registrationCard}>
            <Pressable
              style={({ pressed }) => [
                styles.cardPressable,
                pressed && styles.registrationCardPressed,
              ]}
              onPress={() => {
                router.push({
                  pathname: '/(main)/registrations/[registrationNo]' as any,
                  params: { registrationNo: item.registrationNo || '' }
                });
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
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusText}>{item.status}</Text>
                  </View>
                )}
              </View>

              <View style={styles.cardDetails}>
                {item.phoneNo && (
                  <Text style={styles.detailValue}>{item.phoneNo}</Text>
                )}
                {item.submittedDate && (
                  <Text style={styles.detailDate}>{formatDate(item.submittedDate)}</Text>
                )}
              </View>
            </Pressable>

            <View style={styles.cardActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.viewDetailsButton,
                  pressed && styles.viewDetailsButtonPressed,
                ]}
                onPress={() => {
                  router.push({
                    pathname: '/(main)/registrations/[registrationNo]' as any,
                    params: { registrationNo: item.registrationNo || '' }
                  });
                }}
              >
                <Ionicons name="eye" size={18} color={Colors.primary} />
                <Text style={styles.viewDetailsButtonText}>View Details</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.receiveFeeButton,
                  pressed && styles.receiveFeeButtonPressed,
                  isReceivingFee === item.registrationNo && styles.receiveFeeButtonDisabled,
                ]}
                onPress={() => handleReceiveFee(item)}
                disabled={isReceivingFee === item.registrationNo}
              >
                {isReceivingFee === item.registrationNo ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="cash" size={18} color="#FFFFFF" />
                    <Text style={styles.receiveFeeButtonText}>Pay Registration Fee</Text>
                  </>
                )}
              </Pressable>
            </View>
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
    gap: 12,
  },
  cardPressable: {
    flex: 1,
  },
  registrationCardPressed: {
    opacity: 0.7,
  },
  cardActions: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  viewDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  viewDetailsButtonPressed: {
    opacity: 0.7,
  },
  viewDetailsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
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
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.secondary,
    textTransform: 'uppercase',
  },
  cardDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  detailValue: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  detailDate: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  receiveFeeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: Colors.secondary,
  },
  receiveFeeButtonPressed: {
    opacity: 0.85,
  },
  receiveFeeButtonDisabled: {
    opacity: 0.6,
  },
  receiveFeeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

