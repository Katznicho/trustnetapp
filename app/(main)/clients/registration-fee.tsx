import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { CollectionMethodPicker, type CollectionMethod } from '@/components/collection-method-picker';
import {
  ActionButton,
  Countdown,
  Field,
  FieldLabel,
  FormHeader,
  FormSection,
  ONBOARDING_STEPS,
  StatusBanner,
  StepIndicator,
  formScreen,
  useCountdown,
} from '@/components/form-kit';
import { KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { Colors } from '@/constants/colors';
import {
  checkMobileMoneyTransactionStatus,
  getCustomerRegistrationPayments,
  sendRegistrationFeeStkPush,
  type MobileMoneyStatus,
} from '@/services/customers';
import { formatCurrency, formatUgandaPhone } from '@/utils/format';
import { confirmMoMoProvider, detectMoMoProvider, networkLabel, toUgandaNationalNumber } from '@/utils/mobile-network';
import { NetworkHint, useAutoSelectNetwork } from '@/components/network-hint';

/** How long the agent waits for the customer before they can resend */
const PROMPT_WAIT_SECONDS = 60;
const POLL_INTERVAL_MS = 5_000;
const MAX_POLLS = 36; // ~3 minutes per prompt
const AUTO_SUBMIT_DELAY_MS = 1_500;

/**
 * Registration fee (mandatory). The payment prompt is sent automatically when the
 * screen opens; BC determines the amount. Payment is confirmed with
 * CheckMobileMoneyTransactionStatus, and the registration is only submitted once paid.
 * If the prompt is not received, the agent can resend it after one minute, to the same
 * or a different number / network. Payments recorded so far are listed for reference.
 */
export default function RegistrationFeeScreen() {
  const params = useLocalSearchParams<{
    registrationNo: string;
    name: string;
    phoneNumber: string;
    email?: string;
    address?: string;
    nationalId?: string;
    idType?: string;
    idFrontImage?: string;
    idBackImage?: string;
    agentId?: string;
  }>();

  const [method, setMethod] = useState<CollectionMethod>(detectMoMoProvider(params.phoneNumber ?? '') ?? 'mtn');
  const [phoneNo, setPhoneNo] = useState(toUgandaNationalNumber(params.phoneNumber ?? ''));
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendCount, setSendCount] = useState(0);
  const [transactionUID, setTransactionUID] = useState<string | undefined>();
  const [payStatus, setPayStatus] = useState<MobileMoneyStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | undefined>();
  const [isChecking, setIsChecking] = useState(false);
  const [payments, setPayments] = useState<any[]>([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const pollCount = useRef(0);
  const autoSent = useRef(false);
  const wait = useCountdown(PROMPT_WAIT_SECONDS);
  const startWait = wait.start;

  const pushSent = sendCount > 0;
  const paid = payStatus === 'success';
  const failed = payStatus === 'failed';
  const waiting = pushSent && !paid && !failed && wait.running;

  const formattedPhone = formatUgandaPhone(phoneNo);
  const phoneValid = /^7\d{8}$/.test(phoneNo);
  const providerLabel = networkLabel(method === 'airtel' ? 'airtel' : 'mtn');
  const promptTarget = `+${formattedPhone}`;
  // Payment details can only change between attempts
  const locked = isSending || waiting || paid;
  useAutoSelectNetwork(phoneNo, method, setMethod, !locked);

  const loadPayments = useCallback(async () => {
    if (!params.registrationNo) return;
    setIsLoadingPayments(true);
    try {
      setPayments(await getCustomerRegistrationPayments(params.registrationNo));
    } catch {
      // The list is informational; keep what we have
    } finally {
      setIsLoadingPayments(false);
    }
  }, [params.registrationNo]);

  const sendPrompt = useCallback(
    async (provider: CollectionMethod, phone: string) => {
      if (!params.registrationNo) return;
      setIsSending(true);
      setSendError(null);
      try {
        const result = await sendRegistrationFeeStkPush(
          provider === 'airtel' ? 'airtel' : 'mtn',
          params.registrationNo,
          phone
        );
        setSendCount((n) => n + 1);
        setTransactionUID(result.transactionUID);
        setPayStatus('pending');
        setStatusMessage(undefined);
        pollCount.current = 0;
        startWait();
      } catch (error: any) {
        setSendError(error.message || 'The payment prompt could not be sent.');
      } finally {
        setIsSending(false);
      }
    },
    [params.registrationNo, startWait]
  );

  // Manual send/resend: double-check the network matches the number first
  const handleSendPress = async () => {
    const provider = await confirmMoMoProvider(method === 'airtel' ? 'airtel' : 'mtn', phoneNo);
    if (!provider) return;
    if (provider !== method) setMethod(provider);
    sendPrompt(provider, formattedPhone);
  };

  // On open: send the prompt automatically and load any payments already recorded
  useEffect(() => {
    if (autoSent.current) return;
    autoSent.current = true;
    loadPayments();
    if (phoneValid && detectMoMoProvider(phoneNo) === method) sendPrompt(method, formattedPhone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkStatus = useCallback(async (source: 'button' | 'auto' = 'auto') => {
    // TEMP (testing)
    console.log(`[RegistrationFee] check status (${source})`, JSON.stringify({ transactionUID: transactionUID ?? null }));
    if (!transactionUID) {
      loadPayments();
      return;
    }
    setIsChecking(true);
    try {
      const result = await checkMobileMoneyTransactionStatus(transactionUID);
      setPayStatus(result.status);
      setStatusMessage(result.message);
      if (result.status !== 'pending') loadPayments();
    } catch (error: any) {
      setStatusMessage(error.message);
    } finally {
      setIsChecking(false);
    }
  }, [transactionUID, loadPayments]);

  // Poll the transaction status while the payment is pending
  useEffect(() => {
    // TEMP (testing)
    console.log('[RegistrationFee] polling check', JSON.stringify({ payStatus, transactionUID: transactionUID ?? null }));
    if (payStatus !== 'pending' || !transactionUID) return;
    const timer = setInterval(() => {
      pollCount.current += 1;
      if (pollCount.current > MAX_POLLS) {
        clearInterval(timer);
        return;
      }
      checkStatus('auto');
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [payStatus, transactionUID, checkStatus]);

  const goToSubmission = useCallback(() => {
    router.replace({ pathname: '/(main)/clients/register-success', params });
  }, [params]);

  // Payment confirmed: submit the registration
  useEffect(() => {
    if (!paid) return;
    const t = setTimeout(goToSubmission, AUTO_SUBMIT_DELAY_MS);
    return () => clearTimeout(t);
  }, [paid, goToSubmission]);

  return (
    <KeyboardAwareForm style={formScreen.container} contentContainerStyle={formScreen.content}>
      <FormHeader title="Registration fee" />
      <StepIndicator steps={ONBOARDING_STEPS} current={4} />

      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Registration No.</Text>
          <Text style={styles.summaryValue}>{params.registrationNo}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Customer</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {params.name || '—'}
          </Text>
        </View>
      </View>

      {/* ---------------- Status ---------------- */}
      {isSending ? (
        <StatusBanner tone="info" loading title={`Sending ${providerLabel} prompt to ${promptTarget}…`} />
      ) : sendError ? (
        <StatusBanner tone="error" title="Prompt not sent" message={sendError} />
      ) : paid ? (
        <StatusBanner tone="success" loading title="Payment received" message="Submitting the registration…" />
      ) : failed ? (
        <StatusBanner
          tone="error"
          title="Payment not completed"
          message={statusMessage ?? 'Resend the prompt, or try a different number or network.'}
        />
      ) : waiting ? (
        <>
          <Countdown remaining={wait.remaining} total={wait.total} label="Waiting for customer approval" />
          <StatusBanner
            tone="info"
            loading={!!transactionUID}
            title={`${providerLabel} prompt sent to ${promptTarget}`}
            message={
              statusMessage ??
              (sendCount > 1 ? `Attempt ${sendCount}. ` : '') + 'Ask the customer to enter their PIN to pay.'
            }
          />
        </>
      ) : pushSent ? (
        <StatusBanner
          tone="warning"
          title="No payment received yet"
          message="Resend the prompt, or try a different number or network."
        />
      ) : null}

      {/* ---------------- Payment details ---------------- */}
      <FormSection icon="phone-portrait-outline" title="Pay with">
        <View style={{ gap: 6 }}>
          <FieldLabel label="Network" required />
          <CollectionMethodPicker value={method} onChange={setMethod} methods={['airtel', 'mtn']} disabled={locked} />
        </View>
        <Field
          label="Mobile money number"
          required
          prefix="+256"
          value={phoneNo}
          onChangeText={(t) => setPhoneNo(toUgandaNationalNumber(t))}
          placeholder="7XX XXX XXX"
          keyboardType="phone-pad"
          maxLength={13}
          editable={!locked}
          error={phoneNo.length === 9 && !phoneValid ? 'Ugandan mobile numbers start with 7' : null}
        />
        {phoneValid ? <NetworkHint phone={phoneNo} method={method} /> : null}
      </FormSection>

      {/* ---------------- Actions ---------------- */}
      {paid ? (
        <ActionButton label="Submit registration" icon="arrow-forward" onPress={goToSubmission} />
      ) : waiting ? (
        transactionUID ? (
          <ActionButton
            label="Check payment status"
            icon="refresh"
            variant="secondary"
            onPress={() => checkStatus('button')}
            loading={isChecking}
            loadingLabel="Checking…"
          />
        ) : null
      ) : (
        <>
          <ActionButton
            label={pushSent ? `Resend ${providerLabel} prompt` : `Send ${providerLabel} prompt`}
            icon={pushSent ? 'refresh' : 'send'}
            onPress={handleSendPress}
            disabled={!phoneValid}
            loading={isSending}
            loadingLabel="Sending…"
          />
          {pushSent && transactionUID && !isSending ? (
            <ActionButton
              label="Check payment status"
              icon="refresh"
              variant="secondary"
              onPress={() => checkStatus('button')}
              loading={isChecking}
              loadingLabel="Checking…"
            />
          ) : null}
        </>
      )}

      {/* ---------------- Payments recorded in BC ---------------- */}
      <FormSection icon="receipt-outline" title="Registration payments">
        {isLoadingPayments && payments.length === 0 ? (
          <View style={styles.paymentsEmpty}>
            <ActivityIndicator size="small" color={Colors.primary} />
          </View>
        ) : payments.length === 0 ? (
          <Text style={styles.paymentsEmptyText}>No payments recorded yet</Text>
        ) : (
          <View>
            {payments.map((payment, i) => (
              <PaymentRow key={i} payment={payment} first={i === 0} />
            ))}
          </View>
        )}
        <ActionButton
          label="Refresh"
          icon="refresh"
          variant="ghost"
          onPress={loadPayments}
          loading={isLoadingPayments}
          loadingLabel="Refreshing…"
        />
      </FormSection>
    </KeyboardAwareForm>
  );
}

/** Field names are not fixed yet, so read the common variants */
const pick = (obj: any, ...keys: string[]) => {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return undefined;
};

function PaymentRow({ payment, first }: { payment: any; first: boolean }) {
  const amount = Number(pick(payment, 'amount', 'Amount', 'amountPaid', 'payAmount', 'paidAmount') ?? NaN);
  const date = pick(payment, 'postingDate', 'paymentDate', 'date', 'Date', 'transactionDate', 'createdAt');
  const status = pick(payment, 'status', 'Status', 'paymentStatus', 'transactionStatus');
  const reference = pick(payment, 'transactionUID', 'reference', 'Reference', 'documentNo', 'transactionId', 'externalReference');
  const channel = pick(payment, 'paymentMethod', 'method', 'network', 'channel', 'provider');
  const phone = pick(payment, 'phoneNo', 'phoneNumber', 'msisdn');
  const ok = status ? /success|complete|paid|posted|approved/i.test(String(status)) && !/unsuccess/i.test(String(status)) : undefined;

  return (
    <View style={[styles.paymentRow, !first && styles.paymentRowBorder]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.paymentAmount}>
          {Number.isFinite(amount) ? formatCurrency(amount, 'UGX', 0) : '—'}
        </Text>
        <Text style={styles.paymentMeta} numberOfLines={1}>
          {[channel, phone, date].filter(Boolean).join(' · ') || '—'}
        </Text>
        {reference ? (
          <Text style={styles.paymentRef} numberOfLines={1}>
            Ref: {String(reference)}
          </Text>
        ) : null}
      </View>
      {status ? (
        <View style={[styles.paymentBadge, ok ? styles.paymentBadgeOk : styles.paymentBadgeOther]}>
          <Text style={[styles.paymentBadgeText, ok ? styles.paymentBadgeTextOk : styles.paymentBadgeTextOther]}>
            {String(status)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}


const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  summaryItem: { flex: 1, gap: 4 },
  summaryDivider: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: 16 },
  summaryLabel: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryValue: { fontSize: 16, fontWeight: '700', color: Colors.textInverse },
  paymentsEmpty: { paddingVertical: 12, alignItems: 'center' },
  paymentsEmptyText: { fontSize: 14, color: Colors.textTertiary, textAlign: 'center', paddingVertical: 8 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  paymentRowBorder: { borderTopWidth: 1, borderTopColor: Colors.borderLight },
  paymentAmount: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  paymentMeta: { fontSize: 13, color: Colors.textSecondary },
  paymentRef: { fontSize: 12, color: Colors.textTertiary },
  paymentBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  paymentBadgeOk: { backgroundColor: '#ECFDF5' },
  paymentBadgeOther: { backgroundColor: '#F1F5F9' },
  paymentBadgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  paymentBadgeTextOk: { color: '#047857' },
  paymentBadgeTextOther: { color: Colors.textSecondary },
});
