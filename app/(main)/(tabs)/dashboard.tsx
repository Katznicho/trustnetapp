import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { QuickActionButton } from '@/components/quick-action-button';
import { SummaryCard } from '@/components/summary-card';
import { Colors } from '@/constants/colors';
import { getAgentDashboard, getAgentLoansDueToday, getAgentOverdueLoans } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency } from '@/utils/format';

export default function DashboardScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentName = agent?.name ?? 'Agent';
  const agentId = agent?.id ?? '';
  const clients = useClientsStore((state) => state.clients);
  const fetchClients = useClientsStore((state) => state.fetchClients);
  const [dashboardData, setDashboardData] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  useEffect(() => {
    if (agentId) {
      loadDashboard();
    }
  }, [agentId]);

  const loadDashboard = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Fetch dashboard data and clients in parallel
      const [dashboard] = await Promise.all([
        getAgentDashboard(agentId).catch(() => null),
        fetchClients(agentId).catch(() => {}),
      ]);

      setDashboardData(dashboard);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  // Map API response fields to display format
  const myClients = dashboardData?.myClients ?? 0;
  const myLoans = dashboardData?.myLoans ?? 0;
  const myClosedLoans = dashboardData?.myClosedLoans ?? 0;
  const openTransactions = dashboardData?.openTransactions ?? 0;
  const openTransactionsAmount = dashboardData?.openTransactionsAmount ?? 0;
  const myCollections = dashboardData?.myCollections ?? 0;
  const myCollectionsAmount = dashboardData?.myCollectionsAmount ?? 0;
  const openRegistrations = dashboardData?.openRegistrations ?? 0;
  const openLoanCollections = dashboardData?.openLoanCollections ?? 0;
  const openCustomerDeposits = dashboardData?.openCustomerDeposits ?? 0;
  const submittedRegistrations = dashboardData?.submittedRegistrations ?? 0;
  const approvedRegistrations = dashboardData?.approvedRegistrations ?? 0;
  const myLoansDueToday = dashboardData?.myLoansDueToday ?? 0;
  const myOverdueLoans = dashboardData?.myOverdueLoans ?? 0;
  
  // Use recentCustomers from API if available, otherwise use clients from store
  // Map API customers to client format if needed
  const apiRecentCustomers = dashboardData?.recentCustomers ?? dashboardData?.recentClients;
  
  const recentClients = apiRecentCustomers && Array.isArray(apiRecentCustomers) && apiRecentCustomers.length > 0
    ? apiRecentCustomers.map((customer: any) => {
        // Combine firstName and otherNames if available, otherwise fallback to other name fields
        let name = 'Unknown';
        if (customer.firstName && customer.otherNames) {
          name = `${customer.firstName.trim()} ${customer.otherNames.trim()}`.trim();
        } else if (customer.firstName) {
          name = customer.firstName.trim();
        } else if (customer.otherNames) {
          name = customer.otherNames.trim();
        } else {
          name = customer.name || customer.fullName || customer.customerName || 'Unknown';
        }
        
        return {
          id: customer.id || customer.customerId || customer.customerNo || `client-${Date.now()}`,
          name: name,
          phoneNumber: customer.phoneNo || customer.phoneNumber || '',
          loanProduct: customer.loanProduct || customer.productName || '',
        };
      })
    : clients.slice(0, 5);

  const handleAddClient = () => {
    router.push('/(main)/clients/create');
  };

  const handleRecordPayment = () => {
    router.push('/(main)/(tabs)/payments');
  };

  const handleViewClients = () => {
    router.push('/(main)/(tabs)/clients');
  };

  const handleViewPayments = () => {
    router.push('/(main)/payments/transactions');
  };

  const handleClientsPress = () => {
    router.push('/(main)/(tabs)/clients');
  };

  const handleLoansPress = () => {
    router.push('/(main)/(tabs)/loans');
  };

  const handleTransactionsPress = () => {
    router.push('/(main)/(tabs)/payments');
  };

  const handleCollectionsPress = () => {
    router.push('/(main)/(tabs)/payments');
  };

  const handleRegistrationsPress = () => {
    router.push('/(main)/registrations/submitted');
  };

  const handleDepositsPress = () => {
    router.push('/(main)/(tabs)/payments');
  };

  const handleLoanCollectionsPress = () => {
    router.push('/(main)/(tabs)/loans');
  };

  const handleSubmittedRegistrationsPress = () => {
    router.push('/(main)/registrations/submitted');
  };

  const handleApprovedRegistrationsPress = () => {
    router.push('/(main)/registrations/approved');
  };

  const handleOverdueLoansPress = () => {
    router.push('/(main)/(tabs)/loans');
  };

  const handleLoansDueTodayPress = async () => {
    if (!agentId) return;
    try {
      await getAgentLoansDueToday(agentId);
    } catch {
      // Ignore errors here; navigation still proceeds
    } finally {
      router.push('/(main)/(tabs)/loans');
    }
  };

  const handleMyOverdueLoansPress = async () => {
    if (!agentId) return;
    try {
      await getAgentOverdueLoans(agentId);
    } catch {
      // Ignore errors here; navigation still proceeds
    } finally {
      router.push('/(main)/(tabs)/loans');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  if (error && !dashboardData && clients.length === 0) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.retryText} onPress={loadDashboard}>Tap to retry</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      contentContainerStyle={styles.container} 
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={loadDashboard} tintColor={Colors.primary} />
      }
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back, {agentName}</Text>
          <Text style={styles.subtitle}>Performance overview</Text>
        </View>
      </View>

      {/* Primary Metrics - 2x3 Grid */}
      <View style={styles.primaryMetrics}>
        <SummaryCard
          title="My Clients"
          value={myClients.toString()}
          helperText="Total registered"
          onPress={handleClientsPress}
        />
        <SummaryCard
          title="Active Loans"
          value={myLoans.toString()}
          helperText={`${myClosedLoans} closed`}
          onPress={handleLoansPress}
        />
        <SummaryCard
          title="Transactions"
          value={openTransactions.toString()}
          helperText="Pending count"
          onPress={handleTransactionsPress}
        />
        <SummaryCard
          title="Transactions Amount"
          value={formatCurrency(openTransactionsAmount, 'UGX', 0)}
          helperText="Pending amount"
          onPress={handleTransactionsPress}
        />
        <SummaryCard
          title="Collections Due"
          value={myCollections.toString()}
          onPress={handleCollectionsPress}
        />
        <SummaryCard
          title="Collections Due Amount"
          value={formatCurrency(myCollectionsAmount, 'UGX', 0)}
          onPress={handleCollectionsPress}
        />
        <SummaryCard
          title="Loans Due Today"
          value={myLoansDueToday.toString()}
          helperText="Due today"
          onPress={handleLoansDueTodayPress}
        />
        <SummaryCard
          title="My Overdue Loans"
          value={myOverdueLoans.toString()}
          helperText="Past due"
          onPress={handleMyOverdueLoansPress}
        />
      </View>

      {/* Secondary Metrics - Compact List */}
      <View style={styles.secondarySection}>
        <Text style={styles.secondaryTitle}>Additional Information</Text>
        <View style={styles.secondaryMetrics}>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryMetric,
              pressed && styles.secondaryMetricPressed,
            ]}
            onPress={handleRegistrationsPress}
          >
            <Text style={styles.secondaryLabel}>Open Registrations</Text>
            <Text style={styles.secondaryValue}>{openRegistrations}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryMetric,
              pressed && styles.secondaryMetricPressed,
            ]}
            onPress={handleDepositsPress}
          >
            <Text style={styles.secondaryLabel}>Customer Deposits</Text>
            <Text style={styles.secondaryValue}>{formatCurrency(openCustomerDeposits, 'UGX', 0)}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryMetric,
              pressed && styles.secondaryMetricPressed,
            ]}
            onPress={handleLoanCollectionsPress}
          >
            <Text style={styles.secondaryLabel}>Loan Collections</Text>
            <Text style={styles.secondaryValue}>{openLoanCollections}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryMetric,
              pressed && styles.secondaryMetricPressed,
            ]}
            onPress={handleSubmittedRegistrationsPress}
          >
            <Text style={styles.secondaryLabel}>Submitted Registrations</Text>
            <Text style={styles.secondaryValue}>{submittedRegistrations}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryMetric,
              pressed && styles.secondaryMetricPressed,
            ]}
            onPress={handleApprovedRegistrationsPress}
          >
            <Text style={styles.secondaryLabel}>Approved Registrations</Text>
            <Text style={styles.secondaryValue}>{approvedRegistrations}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryMetric,
              pressed && styles.secondaryMetricPressed,
            ]}
            onPress={handleOverdueLoansPress}
          >
            <Text style={styles.secondaryLabel}>Overdue Loans</Text>
            <Text style={[styles.secondaryValue, myOverdueLoans > 0 && styles.overdueValue]}>
              {myOverdueLoans}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActionsGrid}>
          <QuickActionButton
            icon="person-add"
            label="Add Client"
            onPress={handleAddClient}
            variant="primary"
          />
          <QuickActionButton
            icon="card"
            label="Record Payment"
            onPress={handleRecordPayment}
            variant="secondary"
          />
          <QuickActionButton
            icon="people"
            label="View Clients"
            onPress={handleViewClients}
            variant="outline"
          />
          <QuickActionButton
            icon="receipt"
            label="View Payments"
            onPress={handleViewPayments}
            variant="outline"
          />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Clients</Text>
          {recentClients.length > 0 && (
            <Text style={styles.seeAll} onPress={handleViewClients}>
              See all
            </Text>
          )}
        </View>
        {recentClients.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No clients onboarded yet</Text>
            <Text style={styles.emptyStateSubtext}>Start by adding your first client using the quick action above</Text>
          </View>
        ) : (
          <View style={styles.clientsList}>
            {recentClients.map((client: { id: string; name: string; phoneNumber: string; loanProduct: string }) => (
              <Pressable
                key={client.id}
                style={({ pressed }) => [
                  styles.clientCard,
                  pressed && styles.clientCardPressed,
                ]}
                onPress={() => router.push(`/(main)/clients/${client.id}`)}
              >
                <View style={styles.clientInfo}>
                  <Text style={styles.clientName}>{client.name}</Text>
                  <Text style={styles.clientMeta}>{client.phoneNumber}</Text>
                </View>
                {client.loanProduct && (
                  <View style={styles.loanBadge}>
                    <Text style={styles.loanProduct}>{client.loanProduct}</Text>
                  </View>
                )}
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 28,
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: Colors.background,
    gap: 12,
  },
  errorText: {
    fontSize: 16,
    color: Colors.error,
    textAlign: 'center',
  },
  retryText: {
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '600',
    marginTop: 8,
  },
  header: {
    marginTop: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  primaryMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  secondarySection: {
    gap: 12,
  },
  secondaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  secondaryMetrics: {
    gap: 10,
    padding: 16,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  secondaryMetric: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryMetricPressed: {
    opacity: 0.7,
  },
  secondaryLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
    flex: 1,
  },
  secondaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.primary,
  },
  section: {
    gap: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: -0.3,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.secondary,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  emptyState: {
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  clientsList: {
    gap: 12,
  },
  clientCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  clientCardPressed: {
    opacity: 0.7,
    backgroundColor: Colors.borderLight,
  },
  clientInfo: {
    flex: 1,
    gap: 4,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  clientMeta: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  loanBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.infoLight,
  },
  loanProduct: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.secondary,
  },
  overdueValue: {
    color: Colors.error,
  },
});

