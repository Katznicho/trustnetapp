import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, ListRenderItem, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { getInitials, SearchBar, SegmentedControl, StateView } from '@/components/ui';
import { Colors } from '@/constants/colors';
import { useClientsStore } from '@/store/clientsStore';
import { useSessionStore } from '@/store/sessionStore';
import { Client } from '@/types';

type TabType = 'all' | 'my';

// Fixed row geometry lets FlatList skip measuring rows (getItemLayout).
const ROW_HEIGHT = 68;
const ROW_GAP = 8;
const ITEM_HEIGHT = ROW_HEIGHT + ROW_GAP;

const openClient = (id: string) => router.push(`/(main)/clients/${id}`);

const ClientRow = memo(function ClientRow({ item }: { item: Client }) {
  const meta = [item.phoneNumber, item.customerNo].filter(Boolean).join('  ·  ');
  return (
    <View style={styles.itemWrapper}>
      <Pressable
        style={({ pressed }) => [styles.clientItem, pressed && styles.clientItemPressed]}
        onPress={() => openClient(item.id)}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
        </View>
        <View style={styles.clientInfo}>
          <Text style={styles.clientName} numberOfLines={1}>
            {item.name}
          </Text>
          {meta ? (
            <Text style={styles.metaText} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.borderDark} />
      </Pressable>
    </View>
  );
});

const renderClient: ListRenderItem<Client> = ({ item }) => <ClientRow item={item} />;
const keyExtractor = (client: Client, index: number) => `${client.id}-${index}`;
const getItemLayout = (_: ArrayLike<Client> | null | undefined, index: number) => ({
  length: ITEM_HEIGHT,
  offset: ITEM_HEIGHT * index,
  index,
});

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

  const currentClients = activeTab === 'all' ? allClients : clients;
  const currentLoading = activeTab === 'all' ? isLoadingAll : isLoading;

  // Keep typing responsive: filter against a deferred copy of the query.
  const deferredQuery = useDeferredValue(searchQuery);

  const filteredClients = useMemo(() => {
    const query = deferredQuery.trim().toLowerCase();
    if (!query) {
      return currentClients;
    }
    return currentClients.filter(
      (client) =>
        client.name?.toLowerCase().includes(query) ||
        client.phoneNumber?.includes(query) ||
        (client.email && client.email.toLowerCase().includes(query)) ||
        (client.customerNo && client.customerNo.toLowerCase().includes(query))
    );
  }, [currentClients, deferredQuery]);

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
      <View style={styles.toolbar}>
        <View style={styles.toolbarRow}>
          <SegmentedControl
            style={{ flex: 1 }}
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'my', label: 'My clients', count: clients.length || undefined },
              { value: 'all', label: 'All clients', count: allClients.length || undefined },
            ]}
          />
          <Pressable
            onPress={handleAddClient}
            style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="Add new client"
          >
            <Ionicons name="person-add" size={18} color={Colors.textInverse} />
          </Pressable>
        </View>
        <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search name, phone or customer no." />
        {filteredClients.length > 0 ? (
          <Text style={styles.listHeader}>
            {filteredClients.length} {filteredClients.length === 1 ? 'client' : 'clients'}
            {deferredQuery ? ' found' : ''}
          </Text>
        ) : null}
      </View>

      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={filteredClients}
        keyExtractor={keyExtractor}
        renderItem={renderClient}
        getItemLayout={getItemLayout}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={currentLoading && currentClients.length > 0} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
        ListEmptyComponent={
          currentLoading ? (
            <StateView loading message="Loading clients…" />
          ) : error ? (
            <StateView
              tone="error"
              icon="cloud-offline-outline"
              title="Couldn't load clients"
              message={error}
              action={{ label: 'Try again', onPress: handleRefresh }}
            />
          ) : searchQuery ? (
            <StateView icon="search-outline" title="No matches" message={`No clients match "${searchQuery}".`} />
          ) : (
            <StateView
              icon="people-outline"
              title={activeTab === 'all' ? 'No customers yet' : 'No clients yet'}
              message={
                activeTab === 'all'
                  ? 'No customers found in the system.'
                  : 'Onboard your first client to start tracking loans and repayments.'
              }
              action={activeTab === 'my' ? { label: 'Add client', onPress: handleAddClient } : undefined}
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
  toolbar: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 10,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },
  itemWrapper: {
    height: ITEM_HEIGHT,
    paddingBottom: ROW_GAP,
  },
  listHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
    marginLeft: 4,
  },
  clientItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  clientItemPressed: {
    backgroundColor: '#F4F7FB',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E6EBF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
  clientInfo: {
    flex: 1,
    gap: 4,
  },
  clientName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  metaText: {
    fontSize: 13,
    color: Colors.textTertiary,
  },
});
