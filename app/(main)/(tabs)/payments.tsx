import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  ListRenderItem,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SegmentedControl, StateView } from '@/components/ui';
import { Colors } from '@/constants/colors';
import { getLoanRepaymentHistory, getSavingsDepositHistory } from '@/services/customers';
import { useLoansStore } from '@/store/loansStore';
import { usePaymentsStore } from '@/store/paymentsStore';
import { useSessionStore } from '@/store/sessionStore';
import { formatCurrency } from '@/utils/format';

type TabType = 'repayments' | 'deposits';

type TxRowData = { type: 'tx'; key: string; item: any; first: boolean; last: boolean };
type PaymentRow = { type: 'header'; key: string; label: string } | TxRowData;

const REPAYMENT_DATE_FIELDS = ['postingDate', 'dateTimeSubmitted', 'paidAt', 'repaymentDate', 'date', 'createdAt'];
const DEPOSIT_DATE_FIELDS = ['postingDate', 'depositedAt', 'depositDate', 'date', 'dateTimeSubmitted', 'createdAt'];
const EMPTY_DATE = '0001-01-01T00:00:00.0000000';

/** Item timestamp; missing or invalid dates (e.g. 0001-01-01) count as "now", as before. */
function itemTimestamp(item: any, fields: string[], now: number): number {
  const dateStr = fields.map((field) => item?.[field]).find(Boolean);
  if (!dateStr || dateStr === EMPTY_DATE) return now;
  const date = new Date(dateStr);
  const ts = date.getTime();
  if (isNaN(ts) || date.getFullYear() < 1900) return now;
  return ts;
}

const txKey = (item: any, index: number) =>
  `${item?.transactionNo || item?.id || item?.repaymentId || item?.depositId || 'tx'}-${index}`;
const rowKey = (row: PaymentRow) => row.key;

const TxRow = memo(function TxRow({
  item,
  isRepayment,
  first,
  last,
  onPress,
}: {
  item: any;
  isRepayment: boolean;
  first: boolean;
  last: boolean;
  onPress: (item: any) => void;
}) {
  const name = item.customerName || item.clientName || item.name || 'N/A';
  const reference = item.transactionNo || item.reference || item.referenceNumber || item.repaymentReference || '—';
  const amount = item.amount || parseFloat(item.repaymentAmount) || 0;
  const subtitle = isRepayment
    ? [item.loanProductName || item.loanProduct, item.loanNo].filter(Boolean).join(' · ') || reference
    : [reference, item.customerNo].filter((v) => v && v !== '—').join(' · ') || '—';

  return (
    <Pressable
      disabled={!isRepayment}
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.txRow,
        first && styles.txRowFirst,
        last ? styles.txRowLast : styles.txRowBorder,
        pressed && styles.txRowPressed,
      ]}
    >
      <View style={[styles.txIcon, isRepayment ? styles.txIconRepay : styles.txIconDeposit]}>
        <Ionicons name={isRepayment ? 'arrow-down' : 'arrow-up'} size={16} color={isRepayment ? '#047857' : Colors.secondary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.txName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.txMeta} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Text style={styles.txAmount}>{formatCurrency(amount, 'UGX', 0)}</Text>
    </Pressable>
  );
});

export default function PaymentsScreen() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const [activeTab, setActiveTab] = useState<TabType>('repayments');
  const payments = usePaymentsStore((state) => state.payments);
  const deposits = usePaymentsStore((state) => state.deposits || []);
  const totalCollected = usePaymentsStore((state) => state.totalCollected);
  const totalDeposits = usePaymentsStore((state) => state.totalDeposits || 0);
  const loans = useLoansStore((state) => state.loans);
  const fetchLoans = useLoansStore((state) => state.fetchLoans);
  const [repaymentHistory, setRepaymentHistory] = useState<any[]>([]);
  const [depositHistory, setDepositHistory] = useState<any[]>([]);
  const [isLoadingRepayments, setIsLoadingRepayments] = useState(false);
  const [isLoadingDeposits, setIsLoadingDeposits] = useState(false);
  const [selectedRepayment, setSelectedRepayment] = useState<any | null>(null);
  const [showRepaymentDetails, setShowRepaymentDetails] = useState(false);

  // Fetch loans when component mounts
  useEffect(() => {
    if (agentId) {
      fetchLoans(agentId);
    }
  }, [agentId, fetchLoans]);

  // Fetch repayment history when repayments tab is active
  useEffect(() => {
    if (activeTab === 'repayments' && agentId) {
      fetchRepaymentHistory();
    }
  }, [activeTab, agentId]);

  // Fetch deposit history when deposits tab is active
  useEffect(() => {
    if (activeTab === 'deposits' && agentId) {
      fetchDepositHistory();
    }
  }, [activeTab, agentId]);

  const fetchRepaymentHistory = async () => {
    if (!agentId) {
      return;
    }

    setIsLoadingRepayments(true);

    try {
      const history = await getLoanRepaymentHistory(agentId);

      // Handle different response formats
      let repayments: any[] = [];
      if (Array.isArray(history)) {
        repayments = history;
      } else if (history && typeof history === 'object') {
        // Check if it's an object with an array property
        const keys = Object.keys(history);
        const arrayKey = keys.find(key => Array.isArray(history[key]));
        if (arrayKey) {
          repayments = history[arrayKey];
        } else {
          // Try to convert object values to array
          const values = Object.values(history);
          repayments = values.filter(item => item && typeof item === 'object') as any[];
        }
      }

      
      setRepaymentHistory(repayments);
    } catch (error: any) {
    } finally {
      setIsLoadingRepayments(false);
    }
  };

  const fetchDepositHistory = async () => {
    if (!agentId) {
      return;
    }

    setIsLoadingDeposits(true);

    try {
      const history = await getSavingsDepositHistory(agentId);

      // Handle different response formats
      let depositsList: any[] = [];
      if (Array.isArray(history)) {
        depositsList = history;
      } else if (history && typeof history === 'object') {
        // Check if it's an object with an array property
        const keys = Object.keys(history);
        const arrayKey = keys.find(key => Array.isArray(history[key]));
        if (arrayKey) {
          depositsList = history[arrayKey];
        } else {
          // Try to convert object values to array
          const values = Object.values(history);
          depositsList = values.filter(item => item && typeof item === 'object') as any[];
        }
      }

      
      setDepositHistory(depositsList);
    } catch (error: any) {
    } finally {
      setIsLoadingDeposits(false);
    }
  };

  // Use API history if available, otherwise fallback to local store
  const repaymentData = repaymentHistory.length > 0 ? repaymentHistory : payments;
  const depositData = depositHistory.length > 0 ? depositHistory : deposits;
  const currentData = activeTab === 'repayments' ? repaymentData : depositData;
  const currentTotal = activeTab === 'repayments' 
    ? (repaymentHistory.length > 0 
        ? repaymentHistory.reduce((sum, r) => sum + (r.amount || 0), 0)
        : totalCollected)
    : (depositHistory.length > 0
        ? depositHistory.reduce((sum, d) => sum + (d.amount || 0), 0)
        : totalDeposits);

  // Group by day (newest first) and flatten into header + transaction rows so every
  // transaction is its own virtualized cell. Timestamps are parsed once per item.
  const listRows = useMemo<PaymentRow[]>(() => {
    const isRepay = activeTab === 'repayments';
    const source: any[] = isRepay
      ? repaymentHistory.length > 0 ? repaymentHistory : payments
      : depositHistory.length > 0 ? depositHistory : deposits;
    const fields = isRepay ? REPAYMENT_DATE_FIELDS : DEPOSIT_DATE_FIELDS;
    const now = Date.now();

    const sorted = source
      .map((item) => ({ item, ts: itemTimestamp(item, fields, now) }))
      .sort((x, y) => y.ts - x.ts);

    const rows: PaymentRow[] = [];
    let currentDay: string | null = null;
    sorted.forEach(({ item, ts }, index) => {
      const day = new Date(ts).toDateString();
      if (day !== currentDay) {
        if (rows.length > 0) (rows[rows.length - 1] as TxRowData).last = true;
        rows.push({ type: 'header', key: `h-${day}`, label: formatSectionDate(day) });
        currentDay = day;
        rows.push({ type: 'tx', key: txKey(item, index), item, first: true, last: false });
      } else {
        rows.push({ type: 'tx', key: txKey(item, index), item, first: false, last: false });
      }
    });
    if (rows.length > 0) (rows[rows.length - 1] as TxRowData).last = true;
    return rows;
  }, [activeTab, payments, deposits, repaymentHistory, depositHistory]);

  const openRepayment = useCallback((item: any) => {
    setSelectedRepayment(item);
    setShowRepaymentDetails(true);
  }, []);

  const renderRow = useCallback<ListRenderItem<PaymentRow>>(
    ({ item }) =>
      item.type === 'header' ? (
        <Text style={styles.sectionDate}>{item.label}</Text>
      ) : (
        <TxRow
          item={item.item}
          isRepayment={activeTab === 'repayments'}
          first={item.first}
          last={item.last}
          onPress={openRepayment}
        />
      ),
    [activeTab, openRepayment],
  );


  const isRepayments = activeTab === 'repayments';
  const isLoadingCurrent = isRepayments ? isLoadingRepayments : isLoadingDeposits;
  const itemCount = currentData.length;

  const formatPostingDate = (dateStr?: string) => {
    if (!dateStr || dateStr === '0001-01-01T00:00:00.0000000') return '—';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const header = (
    <View style={styles.headerBlock}>
      <SegmentedControl
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'repayments', label: 'Repayments' },
          { value: 'deposits', label: 'Deposits' },
        ]}
      />

      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryLabel}>Total {isRepayments ? 'collected' : 'deposited'}</Text>
            <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {formatCurrency(currentTotal, 'UGX', 0)}
            </Text>
            <Text style={styles.summarySub}>
              {itemCount} {isRepayments ? (itemCount === 1 ? 'repayment' : 'repayments') : itemCount === 1 ? 'deposit' : 'deposits'}
            </Text>
          </View>
          <View style={styles.summaryIcon}>
            <Ionicons name={isRepayments ? 'trending-down' : 'trending-up'} size={22} color="#7DD3FC" />
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [styles.recordButton, pressed && { opacity: 0.9 }]}
          onPress={() =>
            router.push(isRepayments ? '/(main)/payments/record-repayment' : '/(main)/payments/record-deposit')
          }
        >
          <Ionicons name="add" size={18} color={Colors.primary} />
          <Text style={styles.recordButtonText}>Record {isRepayments ? 'repayment' : 'deposit'}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={isLoadingCurrent ? [] : listRows}
        keyExtractor={rowKey}
        renderItem={renderRow}
        initialNumToRender={14}
        maxToRenderPerBatch={14}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingCurrent && listRows.length > 0}
            onRefresh={isRepayments ? fetchRepaymentHistory : fetchDepositHistory}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          isLoadingCurrent ? (
            <StateView loading message={`Loading ${isRepayments ? 'repayment' : 'deposit'} history…`} />
          ) : (
            <StateView
              icon={isRepayments ? 'receipt-outline' : 'wallet-outline'}
              title={`No ${isRepayments ? 'repayments' : 'deposits'} yet`}
              message={`${isRepayments ? 'Repayments' : 'Deposits'} you record will appear here.`}
            />
          )
        }
      />

      {/* Repayment Details Modal */}
      <Modal
        visible={showRepaymentDetails}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowRepaymentDetails(false);
          setSelectedRepayment(null);
        }}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Repayment details</Text>
            <Pressable
              style={styles.modalCloseButton}
              hitSlop={8}
              onPress={() => {
                setShowRepaymentDetails(false);
                setSelectedRepayment(null);
              }}
            >
              <Ionicons name="close" size={20} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {selectedRepayment && (
            <ScrollView contentContainerStyle={styles.modalContentContainer}>
              <View style={styles.receiptHero}>
                <View style={styles.receiptIcon}>
                  <Ionicons name="checkmark" size={26} color="#047857" />
                </View>
                <Text style={styles.receiptAmount}>{formatCurrency(selectedRepayment.amount || 0, 'UGX', 0)}</Text>
                <Text style={styles.receiptName}>
                  {selectedRepayment.customerName || selectedRepayment.clientName || 'N/A'}
                </Text>
              </View>

              <View style={styles.detailCard}>
                {[
                  ['Transaction no', selectedRepayment.transactionNo || selectedRepayment.reference],
                  ['Loan no', selectedRepayment.loanNo],
                  ['Loan product', selectedRepayment.loanProductName || selectedRepayment.loanProduct],
                  ['Customer no', selectedRepayment.customerNo],
                  [
                    'Posting date',
                    formatPostingDate(
                      selectedRepayment.postingDate || selectedRepayment.dateTimeSubmitted || selectedRepayment.date,
                    ),
                  ],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value], index, rows) => (
                    <View key={label} style={[styles.detailRow, index < rows.length - 1 && styles.txRowBorder]}>
                      <Text style={styles.detailLabel}>{label}</Text>
                      <Text style={styles.detailValue} selectable>
                        {value}
                      </Text>
                    </View>
                  ))}
              </View>
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

function formatSectionDate(dateKey: string) {
  const date = new Date(dateKey);
  if (isNaN(date.getTime())) return dateKey;
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },
  headerBlock: {
    gap: 12,
    paddingTop: 4,
    paddingBottom: 16,
  },
  summaryCard: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    gap: 16,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
  },
  summaryValue: {
    marginTop: 4,
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textInverse,
    letterSpacing: -0.6,
  },
  summarySub: {
    marginTop: 2,
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
  },
  summaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.surface,
  },
  recordButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  sectionDate: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginLeft: 4,
    paddingTop: 10,
    paddingBottom: 8,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: Colors.surface,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Colors.borderLight,
  },
  txRowFirst: {
    borderTopWidth: 1,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  txRowLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    marginBottom: 10,
  },
  txRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  txRowPressed: {
    backgroundColor: '#F4F7FB',
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIconRepay: {
    backgroundColor: Colors.successLight,
  },
  txIconDeposit: {
    backgroundColor: Colors.infoLight,
  },
  txName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  txMeta: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textTertiary,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E9EEF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContentContainer: {
    padding: 20,
    paddingTop: 4,
    gap: 20,
  },
  receiptHero: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  receiptIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  receiptAmount: {
    fontSize: 30,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.8,
  },
  receiptName: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  detailCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  detailLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  detailValue: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'right',
  },
});
