import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { ActionButton, Countdown, StatusBanner, useCountdown } from '@/components/form-kit';
import { checkMobileMoneyTransactionStatus, type MobileMoneyStatus } from '@/services/customers';

const POLL_INTERVAL_MS = 5_000;
const MAX_POLLS = 36; // ~3 minutes per prompt

export type TrackerStatus = 'idle' | MobileMoneyStatus;

/**
 * Tracks a mobile money (STK push) payment after the prompt has been sent:
 * a one-minute countdown, automatic status checks with CheckMobileMoneyTransactionStatus,
 * and a manual "check status".
 */
export function useMobileMoneyTracker(waitSeconds = 60) {
  const [status, setStatus] = useState<TrackerStatus>('idle');
  const [transactionUID, setTransactionUID] = useState<string | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  const [attempts, setAttempts] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const pollCount = useRef(0);
  const countdown = useCountdown(waitSeconds);
  const startCountdown = countdown.start;

  /** Call after a prompt was sent successfully */
  const begin = useCallback(
    (uid?: string) => {
      setTransactionUID(uid);
      setStatus('pending');
      setMessage(undefined);
      setAttempts((n) => n + 1);
      pollCount.current = 0;
      startCountdown();
    },
    [startCountdown]
  );

  const check = useCallback(async () => {
    if (!transactionUID) return;
    setIsChecking(true);
    try {
      const result = await checkMobileMoneyTransactionStatus(transactionUID);
      setStatus(result.status);
      setMessage(result.message);
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setIsChecking(false);
    }
  }, [transactionUID]);

  // Poll while pending
  useEffect(() => {
    if (status !== 'pending' || !transactionUID) return;
    const timer = setInterval(() => {
      pollCount.current += 1;
      if (pollCount.current > MAX_POLLS) {
        clearInterval(timer);
        return;
      }
      check();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [status, transactionUID, check]);

  const pending = status === 'pending';
  return {
    status,
    message,
    attempts,
    transactionUID,
    isChecking,
    countdown,
    begin,
    check,
    /** Prompt sent, still inside the waiting window */
    waiting: pending && countdown.running,
    /** Waiting window over and still not confirmed */
    timedOut: pending && countdown.done,
    /** Form must not change while a prompt is live or once paid */
    locked: (pending && countdown.running) || status === 'success',
  };
}

type Tracker = ReturnType<typeof useMobileMoneyTracker>;

/**
 * Status + actions for a tracked payment. Renders nothing until a prompt is sent.
 */
export function MobileMoneyStatusPanel({
  tracker,
  target,
  providerLabel,
  successTitle,
  onResend,
  resendDisabled,
  isResending,
  onDone,
  doneLabel = 'Done',
}: {
  tracker: Tracker;
  /** e.g. "+256772123456" */
  target: string;
  providerLabel: string;
  successTitle: string;
  onResend: () => void;
  resendDisabled?: boolean;
  isResending?: boolean;
  onDone: () => void;
  doneLabel?: string;
}) {
  const { status, message, attempts, transactionUID, isChecking, countdown, waiting, timedOut } = tracker;
  if (status === 'idle') return null;

  const checkButton = transactionUID ? (
    <ActionButton
      label="Check payment status"
      icon="refresh"
      variant="secondary"
      onPress={tracker.check}
      loading={isChecking}
      loadingLabel="Checking…"
    />
  ) : null;

  const resendButton = (
    <ActionButton
      label={`Resend ${providerLabel} prompt`}
      icon="refresh"
      onPress={onResend}
      disabled={resendDisabled}
      loading={isResending}
      loadingLabel="Sending…"
    />
  );

  return (
    <View style={{ gap: 16 }}>
      {status === 'success' ? (
        <>
          <StatusBanner tone="success" title={successTitle} message={message} />
          <ActionButton label={doneLabel} icon="checkmark" onPress={onDone} />
        </>
      ) : status === 'failed' ? (
        <>
          <StatusBanner
            tone="error"
            title="Payment not completed"
            message={message ?? 'Resend the prompt, or try a different number or network.'}
          />
          {resendButton}
        </>
      ) : waiting ? (
        <>
          <Countdown remaining={countdown.remaining} total={countdown.total} label="Waiting for customer approval" />
          <StatusBanner
            tone="info"
            loading={!!transactionUID}
            title={`${providerLabel} prompt sent to ${target}`}
            message={(attempts > 1 ? `Attempt ${attempts}. ` : '') + 'Ask the customer to enter their PIN.'}
          />
          {checkButton}
        </>
      ) : timedOut ? (
        <>
          <StatusBanner
            tone="warning"
            title="No confirmation yet"
            message="Resend the prompt, or try a different number or network."
          />
          {resendButton}
          {checkButton}
          <ActionButton label="Close" variant="ghost" onPress={onDone} />
        </>
      ) : null}
    </View>
  );
}
