import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuickActionButton } from '@/components/quick-action-button';
import { Avatar } from '@/components/ui';
import { CardTone, SummaryCard, toneColors } from '@/components/summary-card';
import { Colors } from '@/constants/colors';
import { getAgentDashboard } from '@/services/customers';
import { useCashCollection } from '@/store/agentSettingsStore';
import { useClientsStore } from '@/store/clientsStore';
import { findLocationName, findProfilePhoto, useProfileStore } from '@/store/profileStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency } from '@/utils/format';

type RecentClient = { id: string; name: string; phoneNumber: string; loanProduct: string };

const ugx = (amount: number) => formatCurrency(amount, 'UGX', 0);

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';

const todayLabel = () => {
  try {
    return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  } catch {
    return new Date().toDateString();
  }
};

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const agent = useSessionStore((state) => state.agent);
  // Load the cashless settings (GetAgentLocation) as soon as the agent lands here
  useCashCollection('deposit');
  const agentName = agent?.name ?? 'Agent';
  const agentId = agent?.id ?? '';
  const clients = useClientsStore((state) => state.clients);
  const fetchClients = useClientsStore((state) => state.fetchClients);
  const [dashboardData, setDashboardData] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const profile = useProfileStore((state) => state.profile);
  const fetchProfile = useProfileStore((state) => state.fetchProfile);

  const loadDashboard = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!agentId) return;
      if (mode === 'refresh') setIsRefreshing(true);
      else if (mode === 'initial') setIsLoading(true);
      setError(null);
      try {
        const [dashboard] = await Promise.all([
          getAgentDashboard(agentId).catch(() => null),
          fetchClients(agentId).catch(() => {}),
          fetchProfile(agentId, { force: mode === 'refresh' }).catch(() => {}),
        ]);
        setDashboardData(dashboard);
      } catch (err: any) {
        setError(err?.message || 'Failed to load dashboard');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [agentId, fetchClients, fetchProfile],
  );

  useEffect(() => {
    loadDashboard('initial');
  }, [loadDashboard]);

  // The tab stays mounted, so reload quietly each time the agent comes back to it
  // (e.g. after registering a customer or paying a fee)
  const hasFocusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnce.current) {
        hasFocusedOnce.current = true;
        return;
      }
      loadDashboard('silent');
    }, [loadDashboard]),
  );

  const d = dashboardData ?? {};
  const locationName = findLocationName(d, profile);
  const agentPhoto = findProfilePhoto(profile);
  const myClients: number = d.myClients ?? 0;
  const myLoans: number = d.myLoans ?? 0;
  const myClosedLoans: number = d.myClosedLoans ?? 0;
  const openTransactions: number = d.openTransactions ?? 0;
  const openTransactionsAmount: number = d.openTransactionsAmount ?? 0;
  const myCollections: number = d.myCollections ?? 0;
  const myCollectionsAmount: number = d.myCollectionsAmount ?? 0;
  const openRegistrations: number = d.openRegistrations ?? 0;
  const openLoanCollections: number = d.openLoanCollections ?? 0;
  const openCustomerDeposits: number = d.openCustomerDeposits ?? 0;
  const submittedRegistrations: number = d.submittedRegistrations ?? 0;
  const approvedRegistrations: number = d.approvedRegistrations ?? 0;
  const myLoansDueToday: number = d.myLoansDueToday ?? 0;
  const myOverdueLoans: number = d.myOverdueLoans ?? 0;

  const apiRecentCustomers = d.recentCustomers ?? d.recentClients;
  const recentClients: RecentClient[] =
    Array.isArray(apiRecentCustomers) && apiRecentCustomers.length > 0
      ? apiRecentCustomers.map((customer: any, index: number) => {
          const first = customer.firstName?.trim();
          const other = customer.otherNames?.trim();
          const name =
            [first, other].filter(Boolean).join(' ') ||
            customer.name ||
            customer.fullName ||
            customer.customerName ||
            'Unknown';
          return {
            id: String(customer.id || customer.customerId || customer.customerNo || `client-${index}`),
            name,
            phoneNumber: customer.phoneNo || customer.phoneNumber || '',
            loanProduct: customer.loanProduct || customer.productName || '',
          };
        })
      : clients.slice(0, 5);

  const go = (path: string) => () => router.push(path as any);

  if (isLoading && !dashboardData) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.centeredText}>Loading your dashboard…</Text>
      </View>
    );
  }

  if (error && !dashboardData && clients.length === 0) {
    return (
      <View style={styles.centered}>
        <View style={[styles.stateIcon, { backgroundColor: Colors.errorLight }]}>
          <Ionicons name="cloud-offline-outline" size={28} color={Colors.error} />
        </View>
        <Text style={styles.stateTitle}>Couldn&apos;t load dashboard</Text>
        <Text style={styles.centeredText}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={() => loadDashboard('initial')}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const activityRows: {
    icon: keyof typeof Ionicons.glyphMap;
    tone: CardTone;
    label: string;
    value: string;
    onPress: () => void;
  }[] = [
    { icon: 'document-outline', tone: 'blue', label: 'Open registrations', value: String(openRegistrations), onPress: go('/(main)/registrations/submitted') },
    { icon: 'paper-plane-outline', tone: 'amber', label: 'Submitted registrations', value: String(submittedRegistrations), onPress: go('/(main)/registrations/submitted') },
    { icon: 'checkmark-circle-outline', tone: 'green', label: 'Approved registrations', value: String(approvedRegistrations), onPress: go('/(main)/registrations/approved') },
    { icon: 'cash-outline', tone: 'navy', label: 'Customer deposits', value: ugx(openCustomerDeposits), onPress: go('/(main)/(tabs)/payments') },
    { icon: 'repeat-outline', tone: 'navy', label: 'Loan collections', value: String(openLoanCollections), onPress: go('/(main)/(tabs)/loans') },
  ];

  return (
    <View style={styles.screen}>
      {isFocused && <StatusBar style="light" />}
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadDashboard('refresh')}
            tintColor={Colors.textInverse}
            colors={[Colors.primary]}
            progressViewOffset={insets.top}
          />
        }
      >
        {/* Header */}
        <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
          <View style={styles.heroTop}>
            <Pressable onPress={go('/(main)/(tabs)/settings')} accessibilityLabel="Open profile">
              <Avatar
                name={agentName}
                photo={agentPhoto}
                size={46}
                backgroundColor="rgba(255,255,255,0.14)"
                textColor={Colors.textInverse}
                style={styles.avatar}
              />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroGreeting}>{getGreeting()},</Text>
              <Text style={styles.heroName} numberOfLines={1}>
                {agentName}
              </Text>
            </View>
            <Pressable
              hitSlop={8}
              style={({ pressed }) => [styles.heroIconButton, pressed && { opacity: 0.6 }]}
              onPress={go('/(main)/(tabs)/settings')}
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={20} color={Colors.textInverse} />
            </Pressable>
          </View>
          <View style={styles.heroMeta}>
            {locationName ? (
              <View style={styles.locationChip} accessibilityLabel={`Location: ${locationName}`}>
                <Ionicons name="location" size={13} color="#7DD3FC" />
                <Text style={styles.locationText} numberOfLines={1}>
                  {locationName}
                </Text>
              </View>
            ) : null}
            <Text style={styles.heroDate} numberOfLines={1}>
              {todayLabel()}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.heroCard, pressed && { opacity: 0.9 }]}
            onPress={go('/(main)/loans/collections-due')}
          >
            <Text style={styles.heroCardLabel}>Collections due</Text>
            <Text style={styles.heroCardValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {ugx(myCollectionsAmount)}
            </Text>
            <Text style={styles.heroCardSub}>
              {myCollections} {myCollections === 1 ? 'collection' : 'collections'} outstanding
            </Text>
            <View style={styles.heroDivider} />
            <View style={styles.heroCardRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroMiniLabel}>Pending transactions</Text>
                <Text style={styles.heroMiniValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {ugx(openTransactionsAmount)}
                </Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>{openTransactions} open</Text>
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.body}>
          {/* Attention */}
          <View style={styles.row}>
            <AlertCard
              icon="time-outline"
              label="Due today"
              count={myLoansDueToday}
              tone={myLoansDueToday > 0 ? 'amber' : 'neutral'}
              onPress={go('/(main)/loans/due-today')}
            />
            <AlertCard
              icon="alert-circle-outline"
              label="Overdue"
              count={myOverdueLoans}
              tone={myOverdueLoans > 0 ? 'red' : 'neutral'}
              onPress={go('/(main)/loans/overdue')}
            />
          </View>

          {/* Quick actions */}
          <View style={styles.card}>
            <View style={styles.quickRow}>
              <QuickActionButton icon="person-add-outline" label="Add client" variant="primary" onPress={go('/(main)/clients/create')} />
              <QuickActionButton icon="card-outline" label="Record payment" onPress={go('/(main)/(tabs)/payments')} />
              <QuickActionButton icon="people-outline" label="Clients" onPress={go('/(main)/(tabs)/clients')} />
              <QuickActionButton icon="receipt-outline" label="Transactions" onPress={go('/(main)/payments/transactions')} />
            </View>
          </View>

          {/* Portfolio */}
          <SectionHeader title="Portfolio" />
          <View style={styles.grid}>
            <View style={styles.row}>
              <SummaryCard icon="people-outline" tone="navy" title="Clients" value={String(myClients)} helperText="Total registered" onPress={go('/(main)/(tabs)/clients')} />
              <SummaryCard icon="briefcase-outline" tone="blue" title="Active loans" value={String(myLoans)} helperText={`${myClosedLoans} closed`} onPress={go('/(main)/(tabs)/loans')} />
            </View>
            <View style={styles.row}>
              <SummaryCard icon="swap-horizontal-outline" tone="amber" title="Open transactions" value={String(openTransactions)} helperText="Awaiting processing" onPress={go('/(main)/(tabs)/payments')} />
              <SummaryCard icon="wallet-outline" tone="green" title="Collections due" value={String(myCollections)} helperText="To be collected" onPress={go('/(main)/loans/collections-due')} />
            </View>
          </View>

          {/* Activity */}
          <SectionHeader title="Activity" />
          <View style={[styles.card, styles.listCard]}>
            {activityRows.map((item, index) => {
              const tone = toneColors[item.tone];
              return (
                <Pressable
                  key={item.label}
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.listRow,
                    index < activityRows.length - 1 && styles.listRowBorder,
                    pressed && styles.listRowPressed,
                  ]}
                >
                  <View style={[styles.listIcon, { backgroundColor: tone.bg }]}>
                    <Ionicons name={item.icon} size={17} color={tone.fg} />
                  </View>
                  <Text style={styles.listLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text style={styles.listValue}>{item.value}</Text>
                  <Ionicons name="chevron-forward" size={16} color={Colors.borderDark} />
                </Pressable>
              );
            })}
          </View>

          {/* Recent clients */}
          <SectionHeader
            title="Recent clients"
            action={recentClients.length > 0 ? { label: 'See all', onPress: go('/(main)/(tabs)/clients') } : undefined}
          />
          {recentClients.length === 0 ? (
            <View style={[styles.card, styles.emptyState]}>
              <View style={[styles.stateIcon, { backgroundColor: '#E6EBF4' }]}>
                <Ionicons name="person-add-outline" size={24} color={Colors.primary} />
              </View>
              <Text style={styles.stateTitle}>No clients yet</Text>
              <Text style={styles.centeredText}>Tap “Add client” above to onboard your first client.</Text>
            </View>
          ) : (
            <View style={[styles.card, styles.listCard]}>
              {recentClients.map((client, index) => (
                <Pressable
                  key={client.id}
                  onPress={() => router.push(`/(main)/clients/${client.id}` as any)}
                  style={({ pressed }) => [
                    styles.listRow,
                    index < recentClients.length - 1 && styles.listRowBorder,
                    pressed && styles.listRowPressed,
                  ]}
                >
                  <View style={styles.clientAvatar}>
                    <Text style={styles.clientAvatarText}>{getInitials(client.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clientName} numberOfLines={1}>
                      {client.name}
                    </Text>
                    {!!client.phoneNumber && <Text style={styles.clientMeta}>{client.phoneNumber}</Text>}
                  </View>
                  {!!client.loanProduct && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText} numberOfLines={1}>
                        {client.loanProduct}
                      </Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={Colors.borderDark} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function SectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && (
        <Pressable hitSlop={8} onPress={action.onPress}>
          <Text style={styles.sectionAction}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

function AlertCard({
  icon,
  label,
  count,
  tone,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  count: number;
  tone: CardTone;
  onPress: () => void;
}) {
  const colors = toneColors[tone];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.alertCard,
        { backgroundColor: tone === 'neutral' ? Colors.surface : colors.bg },
        tone === 'neutral' && { borderColor: Colors.borderLight, borderWidth: 1 },
        pressed && { opacity: 0.8 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${count} loans ${label.toLowerCase()}`}
    >
      <View style={styles.alertTop}>
        <Ionicons name={icon} size={18} color={colors.fg} />
        <Ionicons name="arrow-forward" size={14} color={colors.fg} />
      </View>
      <Text style={[styles.alertCount, { color: tone === 'neutral' ? Colors.textPrimary : colors.fg }]}>{count}</Text>
      <Text style={[styles.alertLabel, { color: colors.fg }]}>Loans {label.toLowerCase()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
    backgroundColor: Colors.background,
  },
  centeredText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  stateIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  retryText: {
    color: Colors.textInverse,
    fontWeight: '600',
    fontSize: 15,
  },

  // Hero
  hero: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  heroGreeting: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
  },
  heroName: {
    color: Colors.textInverse,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heroIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMeta: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '65%',
    paddingVertical: 5,
    paddingLeft: 8,
    paddingRight: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  locationText: {
    flexShrink: 1,
    color: Colors.textInverse,
    fontSize: 13,
    fontWeight: '600',
  },
  heroDate: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroCard: {
    marginTop: 12,
    padding: 18,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroCardLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontWeight: '500',
  },
  heroCardValue: {
    marginTop: 4,
    color: Colors.textInverse,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  heroCardSub: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 14,
  },
  heroCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroMiniLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
  },
  heroMiniValue: {
    marginTop: 2,
    color: Colors.textInverse,
    fontSize: 16,
    fontWeight: '700',
  },
  heroPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(14,165,233,0.2)',
  },
  heroPillText: {
    color: '#7DD3FC',
    fontSize: 12,
    fontWeight: '700',
  },

  // Body
  body: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  grid: {
    gap: 12,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: Colors.primary,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  quickRow: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 8,
  },

  alertCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
  },
  alertTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  alertCount: {
    marginTop: 12,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  alertLabel: {
    fontSize: 13,
    fontWeight: '600',
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.secondary,
  },

  listCard: {
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  listRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  listRowPressed: {
    backgroundColor: '#F4F7FB',
  },
  listIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listLabel: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  listValue: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },

  clientAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E6EBF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  clientName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  clientMeta: {
    marginTop: 2,
    fontSize: 13,
    color: Colors.textTertiary,
  },
  badge: {
    maxWidth: 110,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.infoLight,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.secondary,
  },
  emptyState: {
    alignItems: 'center',
    padding: 28,
    gap: 6,
  },
});
