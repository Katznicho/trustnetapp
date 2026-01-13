import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';
import { getCustomerAccountsAlt } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';
import { Client } from '@/types';
import { formatCurrency } from '@/utils/format';

interface WalletAccount {
  accountNo?: string;
  accountNumber?: string;
  accountName?: string;
  name?: string;
  accountType?: string;
  type?: string;
  balance?: number;
  [key: string]: any;
}

export default function ClientDetailsScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const clients = useClientsStore((state) => state.clients);
  const allClients = useClientsStore((state) => state.allClients);
  const [client, setClient] = useState<Client | null>(null);
  const [wallets, setWallets] = useState<WalletAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingWallets, setIsLoadingWallets] = useState(false);

  // Normalize id parameter - handle both string and array (Android issue)
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  useEffect(() => {
    if (id) {
      // Search in both my clients and all clients
      const foundClient = clients.find((c) => c.id === id) || 
                         allClients.find((c) => c.id === id) ||
                         clients.find((c) => c.id === String(id)) ||
                         allClients.find((c) => c.id === String(id));
      
      if (foundClient) {
        setClient(foundClient);
        // Load wallets from backend
        loadWallets((foundClient as any).customerNo || foundClient.id);
      }
      setIsLoading(false);
    } else {
      setIsLoading(false);
    }
  }, [id, clients, allClients]);

  const loadWallets = async (customerNo: string) => {
    try {
      setIsLoadingWallets(true);
      const accounts = await getCustomerAccountsAlt(customerNo);
      
      
      // Filter and categorize accounts into wallets
      const walletAccounts: WalletAccount[] = accounts.map((acc: any) => ({
        accountNo: acc.accountNo || acc.accountNumber || acc.no,
        accountNumber: acc.accountNumber || acc.accountNo || acc.no,
        accountName: acc.accountName || acc.accountType || acc.name || acc.type,
        name: acc.accountName || acc.accountType || acc.name || acc.type,
        accountType: acc.accountType || acc.type,
        type: acc.type || acc.accountType,
        balance: acc.balance || acc.currentBalance || 0,
        ...acc,
      }));

      setWallets(walletAccounts);
    } catch (err: any) {
      // If API fails, set empty wallets array (will show default wallets)
      setWallets([]);
    } finally {
      setIsLoadingWallets(false);
    }
  };

  // Determine wallet type from account
  const getWalletType = (account: WalletAccount): 'deposit' | 'loan' => {
    const accountName = (account.accountName || account.name || '').toLowerCase();
    const accountType = (account.accountType || account.type || '').toLowerCase();
    
    if (accountName.includes('loan') || accountType.includes('loan')) {
      return 'loan';
    }
    return 'deposit';
  };

  // Get wallet display name - use accountType as primary source
  const getWalletName = (account: WalletAccount): string => {
    return account.accountType || account.accountName || account.name || 'Wallet';
  };

  useLayoutEffect(() => {
    if (client) {
      navigation.setOptions({
        title: client.name || 'Client Details',
      });
    }
  }, [client, navigation]);

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: Math.max(insets.top, 20) }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading client details...</Text>
      </View>
    );
  }

  if (!client) {
    return (
      <View style={[styles.errorContainer, { paddingTop: Math.max(insets.top, 20) }]}>
        <Text style={styles.errorText}>Client not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 20) }]}
    >
      <View style={styles.card}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>Name</Text>
            <Text style={styles.value}>{client.name}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Phone Number</Text>
            <Text style={styles.value}>{client.phoneNumber || 'N/A'}</Text>
          </View>

          {(client as any).email && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Email</Text>
              <Text style={styles.value}>{(client as any).email}</Text>
            </View>
          )}

          {(client as any).address && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Address</Text>
              <Text style={styles.value}>{(client as any).address}</Text>
            </View>
          )}

          {(client as any).nationalId && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>National ID</Text>
              <Text style={styles.value}>{(client as any).nationalId}</Text>
            </View>
          )}

          {(client as any).customerNo && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Customer Number</Text>
              <Text style={styles.value}>{(client as any).customerNo}</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>Onboarded On</Text>
            <Text style={styles.value}>
              {client.onboardedAt
                ? new Date(client.onboardedAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : 'N/A'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.walletsContainer}>
        <View style={styles.walletsHeader}>
          <Text style={styles.walletsTitle}>Wallets</Text>
          {isLoadingWallets && (
            <ActivityIndicator size="small" color={Colors.primary} />
          )}
        </View>
        
        {wallets.length === 0 && !isLoadingWallets ? (
          // Default wallets if backend doesn't return any
          <>
            <Pressable
              style={styles.walletButton}
              onPress={() => router.push({
                pathname: '/(main)/clients/[id]/wallet/[type]' as any,
                params: { 
                  id: client.id, 
                  customerNo: (client as any).customerNo || client.id, 
                  type: 'deposit',
                  accountNo: undefined
                }
              })}
            >
              <View style={styles.walletButtonContent}>
                <View style={[styles.walletIconContainer, { backgroundColor: '#E0F2FE' }]}>
                  <Ionicons name="wallet" size={28} color="#0284C7" />
                </View>
                <View style={styles.walletTextContainer}>
                  <Text style={styles.walletTitle}>Deposit Wallet</Text>
                  <Text style={styles.walletSubtitle}>View deposit statements and transactions</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
              </View>
            </Pressable>

            <Pressable
              style={styles.walletButton}
              onPress={() => router.push({
                pathname: '/(main)/clients/[id]/wallet/[type]' as any,
                params: { 
                  id: client.id, 
                  customerNo: (client as any).customerNo || client.id, 
                  type: 'loan',
                  accountNo: undefined
                }
              })}
            >
              <View style={styles.walletButtonContent}>
                <View style={[styles.walletIconContainer, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="cash" size={28} color="#D97706" />
                </View>
                <View style={styles.walletTextContainer}>
                  <Text style={styles.walletTitle}>Loan Wallet</Text>
                  <Text style={styles.walletSubtitle}>View loan statements and repayments</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
              </View>
            </Pressable>
          </>
        ) : (
          // Display wallets from backend
          wallets.map((wallet, index) => {
            const walletType = getWalletType(wallet);
            const isDeposit = walletType === 'deposit';
            
            return (
              <Pressable
                key={wallet.accountNo || wallet.accountNumber || index}
                style={styles.walletButton}
                onPress={() => router.push({
                  pathname: '/(main)/clients/[id]/wallet/[type]' as any,
                  params: { 
                    id: client.id, 
                    customerNo: (client as any).customerNo || client.id, 
                    type: walletType,
                    accountNo: wallet.accountNo || wallet.accountNumber
                  }
                })}
              >
                <View style={styles.walletButtonContent}>
                  <View style={[
                    styles.walletIconContainer, 
                    { backgroundColor: isDeposit ? '#E0F2FE' : '#FEF3C7' }
                  ]}>
                    <Ionicons 
                      name={isDeposit ? "wallet" : "cash"} 
                      size={28} 
                      color={isDeposit ? "#0284C7" : "#D97706"} 
                    />
                  </View>
                  <View style={styles.walletTextContainer}>
                    <Text style={styles.walletTitle}>{getWalletName(wallet)}</Text>
                    <Text style={styles.walletSubtitle}>
                      {wallet.accountNo || wallet.accountNumber || 'Account'}
                      {wallet.balance !== undefined && ` • Balance: ${formatCurrency(wallet.balance, 'UGX', 0)}`}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: 32,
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
    gap: 16,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.error,
  },
  card: {
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 16,
  },
  infoRow: {
    marginBottom: 16,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  backButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  backButtonText: {
    color: Colors.textInverse,
    fontSize: 14,
    fontWeight: '600',
  },
  walletsContainer: {
    marginHorizontal: 20,
    marginTop: 20,
    gap: 12,
  },
  walletsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  walletsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
  },
  walletButton: {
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
  walletButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  walletIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  walletTextContainer: {
    flex: 1,
    gap: 4,
  },
  walletTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  walletSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
});

