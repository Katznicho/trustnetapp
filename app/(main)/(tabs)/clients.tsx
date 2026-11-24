import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { Colors } from '@/constants/colors';
import { useClientsStore } from '@/store/clientsStore';
import { useSessionStore } from '@/store/sessionStore';

type TabType = 'all' | 'my';

export default function ClientsScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const [activeTab, setActiveTab] = useState<TabType>('my');
  const clients = useClientsStore((state) => state.clients);
  const allClients = useClientsStore((state) => state.allClients);
  const isLoading = useClientsStore((state) => state.isLoading);
  const isLoadingAll = useClientsStore((state) => state.isLoadingAll);
  const error = useClientsStore((state) => state.error);
  const fetchClients = useClientsStore((state) => state.fetchClients);
  const fetchAllClients = useClientsStore((state) => state.fetchAllClients);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (activeTab === 'my' && agentId) {
      fetchClients(agentId);
    } else if (activeTab === 'all') {
      fetchAllClients();
    }
  }, [agentId, activeTab, fetchClients, fetchAllClients]);

  // Console log All Customers data
  useEffect(() => {
    if (activeTab === 'all') {
    }
  }, [activeTab, allClients, isLoadingAll]);

  const currentClients = activeTab === 'all' ? allClients : clients;
  const currentLoading = activeTab === 'all' ? isLoadingAll : isLoading;

  const filteredClients = useMemo(() => {
    if (!searchQuery.trim()) {
      return currentClients;
    }
    const query = searchQuery.toLowerCase();
    return currentClients.filter(
      (client) =>
        client.name.toLowerCase().includes(query) ||
        client.phoneNumber.includes(query) ||
        (client.email && client.email.toLowerCase().includes(query)) ||
        (client.customerNo && client.customerNo.toLowerCase().includes(query))
    );
  }, [currentClients, searchQuery]);

  const handleRefresh = useCallback(() => {
    if (activeTab === 'my' && agentId) {
      fetchClients(agentId);
    } else if (activeTab === 'all') {
      fetchAllClients();
    }
  }, [agentId, activeTab, fetchClients, fetchAllClients]);

  const handleAddClient = useCallback(() => {
    router.push('/(main)/clients/create');
  }, []);

  return (
    <View style={styles.container}>
      <Pressable style={styles.addButton} onPress={handleAddClient}>
        <Text style={styles.addButtonText}>+ Add new client</Text>
      </Pressable>

      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <Pressable
          style={[styles.tab, activeTab === 'all' && styles.tabActive]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
            All Customers
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === 'my' && styles.tabActive]}
          onPress={() => setActiveTab('my')}
        >
          <Text style={[styles.tabText, activeTab === 'my' && styles.tabTextActive]}>
            My Customers
          </Text>
        </Pressable>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search clients by name, phone, or email..."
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
        data={filteredClients}
        keyExtractor={(client) => client.id}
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
                <Text style={styles.emptyTitle}>Error loading clients</Text>
                <Text style={styles.emptySubtitle}>{error}</Text>
                <Pressable style={styles.retryButton} onPress={handleRefresh}>
                  <Text style={styles.retryButtonText}>Retry</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Ionicons name="people-outline" size={64} color={Colors.textTertiary} />
                <Text style={styles.emptyTitle}>No clients found</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery
                    ? 'No clients match your search criteria.'
                    : activeTab === 'all'
                    ? 'No customers found in the system.'
                    : 'Start onboarding clients to track commissions and manage repayments.'}
                </Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              styles.clientItem,
              pressed && styles.clientItemPressed,
            ]}
            onPress={() => router.push(`/(main)/clients/${item.id}`)}
          >
            <View style={styles.clientInfo}>
              <Text style={styles.clientName}>{item.name}</Text>
              <Text style={styles.clientPhone}>{item.phoneNumber}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} style={styles.chevron} />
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
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 8,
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
  addButton: {
    margin: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  addButtonText: {
    color: Colors.textInverse,
    fontSize: 16,
    fontWeight: '600',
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
    paddingHorizontal: 16,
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
  clientItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  },
  clientItemPressed: {
    opacity: 0.7,
    backgroundColor: Colors.borderLight,
  },
  clientInfo: {
    flex: 1,
  },
  chevron: {
    marginLeft: 8,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  clientPhone: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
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
});


