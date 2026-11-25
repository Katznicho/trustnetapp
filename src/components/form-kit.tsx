import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { FormTextInput } from '@/components/keyboard-aware-form';
import { cardShadow } from '@/components/ui';
import { Colors } from '@/constants/colors';

type IoniconName = keyof typeof Ionicons.glyphMap;

/* ------------------------------------------------------------------ */
/* Screen header with back button, title and subtitle                  */
/* ------------------------------------------------------------------ */

export function FormHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <View style={kit.header}>
      <Pressable
        onPress={onBack ?? (() => router.back())}
        style={({ pressed }) => [kit.backButton, pressed && kit.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
      >
        <Ionicons name="arrow-back" size={22} color={Colors.primary} />
      </Pressable>
      <Text style={kit.headerTitle}>{title}</Text>
      {subtitle ? <Text style={kit.headerSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Step indicator                                                      */
/* ------------------------------------------------------------------ */

/** The full client onboarding journey, shared by all registration screens */
export const ONBOARDING_STEPS = ['Phone', 'NIN', 'Details', 'Verify', 'Fee'];

export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={kit.steps} accessibilityLabel={`Step ${current + 1} of ${steps.length}: ${steps[current]}`}>
      {steps.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <View key={label} style={kit.stepItem}>
            <View style={kit.stepTrack}>
              <View style={[kit.stepLine, index === 0 && kit.stepLineHidden, (done || active) && kit.stepLineDone]} />
              <View style={[kit.stepDot, done && kit.stepDotDone, active && kit.stepDotActive]}>
                {done ? (
                  <Ionicons name="checkmark" size={13} color={Colors.textInverse} />
                ) : (
                  <Text style={[kit.stepNumber, active && kit.stepNumberActive]}>{index + 1}</Text>
                )}
              </View>
              <View
                style={[kit.stepLine, index === steps.length - 1 && kit.stepLineHidden, done && kit.stepLineDone]}
              />
            </View>
            <Text style={[kit.stepLabel, (done || active) && kit.stepLabelActive]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Section card                                                        */
/* ------------------------------------------------------------------ */

export function FormSection({
  title,
  description,
  icon,
  children,
  style,
}: {
  title: string;
  description?: string;
  icon?: IoniconName;
  children: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[kit.section, style]}>
      <View style={kit.sectionHeader}>
        {icon ? (
          <View style={kit.sectionIcon}>
            <Ionicons name={icon} size={18} color={Colors.primary} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={kit.sectionTitle}>{title}</Text>
          {description ? <Text style={kit.sectionDescription}>{description}</Text> : null}
        </View>
      </View>
      <View style={kit.sectionBody}>{children}</View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Labelled field shell + text field                                   */
/* ------------------------------------------------------------------ */

export function FieldLabel({ label, required, optional }: { label: string; required?: boolean; optional?: boolean }) {
  return (
    <Text style={kit.label}>
      {label}
      {required ? <Text style={kit.required}> *</Text> : null}
      {optional ? <Text style={kit.optional}> (optional)</Text> : null}
    </Text>
  );
}

export function FieldMessage({ hint, error }: { hint?: string; error?: string | null }) {
  if (error) {
    return (
      <View style={kit.messageRow}>
        <Ionicons name="alert-circle" size={14} color={Colors.error} />
        <Text style={kit.errorText}>{error}</Text>
      </View>
    );
  }
  return hint ? <Text style={kit.hint}>{hint}</Text> : null;
}

type FieldProps = TextInputProps & {
  label: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  error?: string | null;
  icon?: IoniconName;
  /** Fixed text shown before the input, e.g. "+256" */
  prefix?: string;
  /** Element shown at the end of the input, e.g. a verified tick */
  trailing?: ReactNode;
  large?: boolean;
};

export function Field({
  label,
  required,
  optional,
  hint,
  error,
  icon,
  prefix,
  trailing,
  large,
  editable = true,
  style,
  ...inputProps
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={kit.field}>
      <FieldLabel label={label} required={required} optional={optional} />
      <View
        style={[
          kit.inputShell,
          large && kit.inputShellLarge,
          focused && kit.inputShellFocused,
          !!error && kit.inputShellError,
          !editable && kit.inputShellDisabled,
        ]}
      >
        {icon ? (
          <Ionicons name={icon} size={18} color={focused ? Colors.primary : Colors.textTertiary} />
        ) : null}
        {prefix ? (
          <View style={kit.prefix}>
            <Text style={[kit.prefixText, large && kit.inputTextLarge]}>{prefix}</Text>
          </View>
        ) : null}
        <FormTextInput
          {...inputProps}
          editable={editable}
          placeholderTextColor="#94A3B8"
          cursorColor={Colors.primary}
          selectionColor={Colors.primary}
          style={[kit.input, large && kit.inputTextLarge, style]}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
        />
        {trailing}
      </View>
      <FieldMessage hint={hint} error={error} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Date field (native picker)                                          */
/* ------------------------------------------------------------------ */

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const toDisplayDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

export function DateField({
  label,
  value,
  onChange,
  required,
  hint,
  error,
  disabled,
  maximumDate,
  minimumDate,
  defaultDate,
}: {
  label: string;
  /** YYYY-MM-DD */
  value: string;
  onChange: (iso: string) => void;
  required?: boolean;
  hint?: string;
  error?: string | null;
  disabled?: boolean;
  maximumDate?: Date;
  minimumDate?: Date;
  /** Date the picker opens on when value is empty */
  defaultDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const current = value ? new Date(`${value}T00:00:00`) : defaultDate ?? new Date();
  const [iosTemp, setIosTemp] = useState(current);

  return (
    <View style={kit.field}>
      <FieldLabel label={label} required={required} />
      <Pressable
        onPress={() => {
          setIosTemp(current);
          setOpen(true);
        }}
        disabled={disabled}
        style={({ pressed }) => [
          kit.inputShell,
          !!error && kit.inputShellError,
          disabled && kit.inputShellDisabled,
          pressed && kit.pressed,
        ]}
        accessibilityRole="button"
      >
        <Ionicons name="calendar-outline" size={18} color={Colors.textTertiary} />
        <Text style={[kit.input, kit.dateText, !value && kit.placeholder]}>
          {value ? toDisplayDate(value) : 'Select date'}
        </Text>
        <Ionicons name="chevron-down" size={18} color={Colors.textTertiary} />
      </Pressable>
      <FieldMessage hint={hint} error={error} />

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={current}
          mode="date"
          display="default"
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onChange={(event, date) => {
            setOpen(false);
            if (event.type === 'set' && date) onChange(toIsoDate(date));
          }}
        />
      ) : null}

      {Platform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable style={kit.sheetOverlay} onPress={() => setOpen(false)}>
            <Pressable style={kit.sheet} onPress={() => {}}>
              <View style={kit.sheetHeader}>
                <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                  <Text style={kit.sheetCancel}>Cancel</Text>
                </Pressable>
                <Text style={kit.sheetTitle}>{label}</Text>
                <Pressable
                  onPress={() => {
                    onChange(toIsoDate(iosTemp));
                    setOpen(false);
                  }}
                  hitSlop={8}
                >
                  <Text style={kit.sheetDone}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={iosTemp}
                mode="date"
                display="spinner"
                maximumDate={maximumDate}
                minimumDate={minimumDate}
                onChange={(_e, date) => date && setIosTemp(date)}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Option chips (gender etc.)                                          */
/* ------------------------------------------------------------------ */

export function OptionChips<T extends string>({
  label,
  required,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  required?: boolean;
  options: { value: T; label: string; icon?: IoniconName }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View style={kit.field}>
      <FieldLabel label={label} required={required} />
      <View style={kit.chips}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              disabled={disabled}
              style={({ pressed }) => [kit.chip, active && kit.chipActive, pressed && kit.pressed]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              {option.icon ? (
                <Ionicons name={option.icon} size={16} color={active ? Colors.textInverse : Colors.textSecondary} />
              ) : null}
              <Text style={[kit.chipText, active && kit.chipTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Status banner                                                       */
/* ------------------------------------------------------------------ */

type Tone = 'success' | 'error' | 'info' | 'warning';

const TONES: Record<Tone, { bg: string; border: string; fg: string; icon: IoniconName }> = {
  success: { bg: '#ECFDF5', border: '#A7F3D0', fg: '#047857', icon: 'checkmark-circle' },
  error: { bg: '#FEF2F2', border: '#FECACA', fg: '#B91C1C', icon: 'close-circle' },
  info: { bg: '#EFF6FF', border: '#BFDBFE', fg: '#1D4ED8', icon: 'information-circle' },
  warning: { bg: '#FFFBEB', border: '#FDE68A', fg: '#B45309', icon: 'warning' },
};

export function StatusBanner({
  tone,
  title,
  message,
  loading,
  children,
}: {
  tone: Tone;
  title: string;
  message?: string;
  loading?: boolean;
  children?: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <View style={[kit.banner, { backgroundColor: t.bg, borderColor: t.border }]} accessibilityRole="alert">
      {loading ? <ActivityIndicator size="small" color={t.fg} /> : <Ionicons name={t.icon} size={20} color={t.fg} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[kit.bannerTitle, { color: t.fg }]}>{title}</Text>
        {message ? <Text style={kit.bannerMessage}>{message}</Text> : null}
        {children}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Verified value row                                                  */
/* ------------------------------------------------------------------ */

export function VerifiedRow({
  icon,
  label,
  value,
  detail,
  onChange,
  changeLabel = 'Change',
  verified = true,
  disabled,
}: {
  icon: IoniconName;
  label: string;
  value: string;
  detail?: string;
  onChange?: () => void;
  changeLabel?: string;
  /** false shows the value muted, without the Verified badge */
  verified?: boolean;
  disabled?: boolean;
}) {
  return (
    <View style={kit.verifiedRow}>
      <View style={kit.verifiedIcon}>
        <Ionicons name={icon} size={18} color={Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={kit.verifiedLabelRow}>
          <Text style={kit.verifiedLabel}>{label}</Text>
          {verified ? (
            <View style={kit.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={11} color="#047857" />
              <Text style={kit.verifiedBadgeText}>Verified</Text>
            </View>
          ) : null}
        </View>
        <Text style={[kit.verifiedValue, !verified && kit.unverifiedValue]}>{value}</Text>
        {detail ? <Text style={kit.verifiedDetail}>{detail}</Text> : null}
      </View>
      {onChange ? (
        <Pressable onPress={onChange} disabled={disabled} hitSlop={8}>
          <Text style={[kit.changeLink, disabled && { opacity: 0.4 }]}>{changeLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export function ActionButton({
  label,
  onPress,
  loading,
  loadingLabel,
  disabled,
  variant = 'primary',
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: IoniconName;
  style?: ViewStyle;
}) {
  const inactive = disabled || loading;
  const fg = variant === 'primary' ? Colors.textInverse : variant === 'secondary' ? Colors.primary : Colors.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        kit.button,
        variant === 'primary' && kit.buttonPrimary,
        variant === 'secondary' && kit.buttonSecondary,
        variant === 'ghost' && kit.buttonGhost,
        disabled && !loading && (variant === 'primary' ? kit.buttonPrimaryDisabled : kit.buttonDisabled),
        pressed && !inactive && kit.buttonPressed,
        style,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
    >
      {loading ? (
        <>
          <ActivityIndicator size="small" color={fg} />
          {loadingLabel ? <Text style={[kit.buttonText, { color: fg }]}>{loadingLabel}</Text> : null}
        </>
      ) : (
        <>
          <Text style={[kit.buttonText, { color: fg }]}>{label}</Text>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Countdown                                                           */
/* ------------------------------------------------------------------ */

/**
 * Wall-clock countdown (stays accurate if the JS thread stalls or the app is backgrounded).
 * Call start() to (re)start it.
 */
export function useCountdown(totalSeconds: number) {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (endAt === null) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [endAt]);

  const start = useCallback(() => {
    setRemaining(totalSeconds);
    setEndAt(Date.now() + totalSeconds * 1000);
  }, [totalSeconds]);

  const started = endAt !== null;
  return { remaining, total: totalSeconds, started, running: started && remaining > 0, done: started && remaining === 0, start };
}

const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function Countdown({
  remaining,
  total,
  label,
  compact,
}: {
  remaining: number;
  total: number;
  label: string;
  /** Single-line variant for inline use (e.g. OTP resend) */
  compact?: boolean;
}) {
  const progress = useRef(new Animated.Value(total > 0 ? remaining / total : 0)).current;
  const last = useRef(remaining);

  useEffect(() => {
    const to = total > 0 ? remaining / total : 0;
    if (remaining > last.current) {
      progress.setValue(to); // restarted: jump back to full
    } else {
      Animated.timing(progress, { toValue: to, duration: 1000, easing: Easing.linear, useNativeDriver: false }).start();
    }
    last.current = remaining;
  }, [remaining, total, progress]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const urgent = remaining <= 10;
  const color = urgent ? Colors.warning : Colors.primary;

  if (compact) {
    return (
      <View style={kit.countdownCompact} accessibilityLabel={`${label} ${remaining} seconds`}>
        <Ionicons name="time-outline" size={16} color={color} />
        <Text style={kit.countdownCompactLabel}>{label}</Text>
        <Text style={[kit.countdownCompactClock, { color }]}>{formatClock(remaining)}</Text>
      </View>
    );
  }

  return (
    <View style={kit.countdown} accessibilityLabel={`${label}, ${remaining} seconds remaining`}>
      <View style={kit.countdownTop}>
        <View style={[kit.countdownIcon, urgent && { backgroundColor: Colors.warningLight }]}>
          <Ionicons name="hourglass-outline" size={18} color={color} />
        </View>
        <Text style={kit.countdownLabel}>{label}</Text>
        <Text style={[kit.countdownClock, { color }]}>{formatClock(remaining)}</Text>
      </View>
      <View style={kit.countdownTrack}>
        <Animated.View style={[kit.countdownFill, { width, backgroundColor: color }]} />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

export const formScreen = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 120, gap: 16 },
});

const kit = StyleSheet.create({
  pressed: { opacity: 0.7 },

  header: { gap: 4, marginBottom: 4 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: 12,
  },
  headerTitle: { fontSize: 26, fontWeight: '700', color: Colors.primary, letterSpacing: -0.3 },
  headerSubtitle: { fontSize: 15, color: Colors.textSecondary, lineHeight: 21 },

  steps: { flexDirection: 'row', marginVertical: 4 },
  stepItem: { flex: 1, alignItems: 'center', gap: 6 },
  stepTrack: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  stepLine: { flex: 1, height: 2, backgroundColor: Colors.borderLight },
  stepLineHidden: { backgroundColor: 'transparent' },
  stepLineDone: { backgroundColor: Colors.primary },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.borderLight,
  },
  stepDotDone: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  stepDotActive: { borderColor: Colors.primary },
  stepNumber: { fontSize: 12, fontWeight: '700', color: Colors.textTertiary },
  stepNumberActive: { color: Colors.primary },
  stepLabel: { fontSize: 11, fontWeight: '600', color: Colors.textTertiary },
  stepLabelActive: { color: Colors.primary },

  section: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 16,
    gap: 16,
    ...cardShadow,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6EBF4',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  sectionDescription: { fontSize: 13, color: Colors.textTertiary, marginTop: 2, lineHeight: 18 },
  sectionBody: { gap: 16 },

  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  required: { color: Colors.error },
  optional: { fontWeight: '400', color: Colors.textTertiary },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    backgroundColor: '#FBFCFE',
  },
  inputShellLarge: { minHeight: 58 },
  inputShellFocused: { borderColor: Colors.primary, backgroundColor: Colors.surface },
  inputShellError: { borderColor: Colors.error, backgroundColor: '#FFFBFB' },
  inputShellDisabled: { backgroundColor: '#F1F5F9' },
  input: { flex: 1, fontSize: 16, color: Colors.textPrimary, paddingVertical: 12 },
  inputTextLarge: { fontSize: 19, fontWeight: '600', letterSpacing: 0.5 },
  prefix: { paddingRight: 10, borderRightWidth: 1, borderRightColor: Colors.borderLight },
  prefixText: { fontSize: 16, fontWeight: '600', color: Colors.textSecondary },
  dateText: { paddingVertical: 14 },
  placeholder: { color: '#94A3B8' },
  hint: { fontSize: 12, color: Colors.textTertiary, lineHeight: 17 },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  errorText: { fontSize: 12, color: Colors.error, flex: 1 },

  chips: { flexDirection: 'row', gap: 10 },
  chip: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    backgroundColor: '#FBFCFE',
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 15, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: Colors.textInverse },

  banner: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: 12, borderWidth: 1 },
  bannerTitle: { fontSize: 14, fontWeight: '700' },
  bannerMessage: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verifiedIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6EBF4',
  },
  verifiedLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verifiedLabel: { fontSize: 12, fontWeight: '600', color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.4 },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#ECFDF5',
  },
  verifiedBadgeText: { fontSize: 10, fontWeight: '700', color: '#047857' },
  verifiedValue: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary, marginTop: 2 },
  unverifiedValue: { color: Colors.textTertiary, fontWeight: '500' },
  verifiedDetail: { fontSize: 13, color: Colors.textSecondary, marginTop: 1 },
  changeLink: { fontSize: 14, fontWeight: '600', color: Colors.secondary },

  button: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  buttonPrimary: { backgroundColor: Colors.primary, ...cardShadow },
  buttonPrimaryDisabled: { backgroundColor: '#94A3B8', shadowOpacity: 0, elevation: 0 },
  buttonSecondary: { backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.primary },
  buttonGhost: { backgroundColor: 'transparent', minHeight: 44 },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },

  countdown: {
    gap: 12,
    padding: 16,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...cardShadow,
  },
  countdownTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  countdownIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6EBF4',
  },
  countdownLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  countdownClock: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  countdownTrack: { height: 6, borderRadius: 3, backgroundColor: Colors.borderLight, overflow: 'hidden' },
  countdownFill: { height: '100%', borderRadius: 3 },
  countdownCompact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  countdownCompactLabel: { fontSize: 14, color: Colors.textSecondary },
  countdownCompactClock: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },

  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: Colors.overlay },
  sheet: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  sheetCancel: { fontSize: 16, color: Colors.textSecondary },
  sheetDone: { fontSize: 16, fontWeight: '700', color: Colors.secondary },
});
