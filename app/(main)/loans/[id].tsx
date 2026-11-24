import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Alert,
} from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { useLoansStore } from '@/store/loansStore';
import { useClientsStore } from '@/store/clientsStore';
import { Loan } from '@/types';
import { formatCurrency } from '@/utils/format';

export default function LoanDetailsScreen() {
  const { id: loanId } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const loans = useLoansStore((state) => state.loans);
  const allLoans = useLoansStore((state) => state.allLoans);
  const clients = useClientsStore((state) => state.clients);
  const [loan, setLoan] = useState<Loan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [client, setClient] = useState<any>(null);

  useEffect(() => {
    if (loanId) {
      // Search in both my loans and all loans
      const foundLoan = [...loans, ...allLoans].find(
        (l) => l.id === loanId || l.loanId === loanId || (l as any).loanNo === loanId
      );
      
      if (foundLoan) {
        setLoan(foundLoan);
        // Find the associated client
        const foundClient = clients.find(
          (c) => c.id === foundLoan.customerId || c.customerNo === foundLoan.customerNo || c.customerNo === (foundLoan as any).customerNo
        );
        if (foundClient) {
          setClient(foundClient);
        }
      }
      setIsLoading(false);
    }
  }, [loanId, loans, allLoans, clients]);

  useLayoutEffect(() => {
    if (loan) {
      navigation.setOptions({
        title: (loan as any).loanProductName || loan.loanProduct || 'Loan Details',
      });
    }
  }, [loan, navigation]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading loan details...</Text>
      </View>
    );
  }

  if (!loan) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={64} color={Colors.error} />
        <Text style={styles.errorText}>Loan not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const loanAmount = Number((loan as any).loanAmount) || Number(loan.loanAmount) || 0;
  const outstandingBalance = Number((loan as any).balance) || Number(loan.outstandingBalance) || 0;
  const interest = Number((loan as any).Interest) || 0;

  const handleRepay = () => {
    router.push({
      pathname: '/(main)/payments/record-loan-repayment',
      params: {
        loanNo: (loan as any).loanNo || loan.id || loan.loanId || '',
        customerName: (loan as any).customerName || loan.customerName || client?.name || '',
        loanProduct: (loan as any).loanProductName || loan.loanProduct || '',
        loanProductCode: (loan as any).loanProductCode || '',
        loanAmount: String(loanAmount),
        Interest: String(interest),
        balance: String(outstandingBalance),
        endDate: (loan as any).endDate || loan.dueDate || '',
        phoneNo:
          (loan as any).phoneNo ||
          (loan as any).phoneNumber ||
          (loan as any).customerPhoneNo ||
          client?.phoneNumber ||
          '',
        customerNo: (loan as any).customerNo || loan.customerNo || client?.customerNo || '',
      },
    });
  };

  const handleViewCustomer = () => {
    if (client) {
      router.push(`/(main)/clients/${client.id}`);
    } else {
      Alert.alert('Error', 'Customer information not available for this loan.');
    }
  };

  const getStatusColor = (status?: string) => {
    const statusLower = status?.toLowerCase() || '';
    if (statusLower.includes('active') || statusLower.includes('current')) {
      return Colors.success;
    } else if (statusLower.includes('overdue') || statusLower.includes('past due')) {
      return Colors.error;
    } else if (statusLower.includes('paid') || statusLower.includes('closed')) {
      return Colors.info;
    }
    return Colors.textSecondary;
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Loan Header Card */}
      <View style={styles.headerCard}>
        <View style={styles.headerContent}>
          <View style={styles.headerIconContainer}>
            <Ionicons name="document-text" size={32} color={Colors.primary} />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.loanProduct}>{(loan as any).loanProductName || loan.loanProduct || 'Loan'}</Text>
            <Text style={styles.loanId}>Loan No: {(loan as any).loanNo || loan.loanId || loan.id}</Text>
            {loan.status && (
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(loan.status) + '20' }]}>
                <Text style={[styles.statusText, { color: getStatusColor(loan.status) }]}>
                  {loan.status.toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Customer Information */}
      {client && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Customer Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.label}>Name</Text>
            <Text style={styles.value}>{loan.customerName || client.name || 'N/A'}</Text>
          </View>
          {loan.customerNo && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Customer Number</Text>
              <Text style={styles.value}>{loan.customerNo}</Text>
            </View>
          )}
          {client.phoneNumber && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Phone Number</Text>
              <Text style={styles.value}>{client.phoneNumber}</Text>
            </View>
          )}
          <Pressable style={styles.viewCustomerButton} onPress={handleViewCustomer}>
            <Text style={styles.viewCustomerText}>View Customer Details</Text>
            <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
          </Pressable>
        </View>
      )}

      {/* Loan Amounts */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Loan Amounts</Text>
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>Outstanding Balance</Text>
          <Text style={[styles.amountValue, styles.outstandingAmount]}>
            {formatCurrency(outstandingBalance, 'UGX', 0)}
          </Text>
        </View>
      </View>

      {/* Loan Details */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Loan Details</Text>
        {((loan as any).endDate || loan.dueDate) && (
          <View style={styles.infoRow}>
            <View style={styles.infoLabelContainer}>
              <Ionicons name="calendar-outline" size={18} color={Colors.textSecondary} />
              <Text style={styles.label}>End Date</Text>
            </View>
            <Text style={styles.value}>{formatDate((loan as any).endDate || loan.dueDate)}</Text>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        {outstandingBalance > 0 && (
          <Pressable
            style={[styles.actionButton, styles.primaryButton]}
            onPress={handleRepay}
          >
            <Ionicons name="cash-outline" size={24} color={Colors.textInverse} />
            <Text style={styles.primaryButtonText}>Create Loan Repayment</Text>
          </Pressable>
        )}
        {client != null && (
          <Pressable
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={handleViewCustomer}
          >
            <Ionicons name="person-outline" size={24} color={Colors.primary} />
            <Text style={styles.secondaryButtonText}>View Customer</Text>
          </Pressable>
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
    padding: 16,
    paddingBottom: 32,
    gap: 16,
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
    backgroundColor: Colors.background,
    gap: 16,
    padding: 24,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.error,
    textAlign: 'center',
  },
  backButton: {
    marginTop: 8,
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
  card: {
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
  headerCard: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    padding: 20,
    marginBottom: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  loanProduct: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textInverse,
  },
  loanId: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  infoLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  label: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  value: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'right',
    flex: 1,
  },
  amountCard: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  amountLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  amountValue: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
  },
  outstandingAmount: {
    color: Colors.error,
  },
  paidAmount: {
    color: Colors.success,
  },
  progressContainer: {
    marginTop: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.success,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  viewCustomerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  viewCustomerText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  actionsContainer: {
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textInverse,
  },
  secondaryButton: {
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
});

