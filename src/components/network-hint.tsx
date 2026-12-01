import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { CollectionMethod } from '@/components/collection-method-picker';
import { Colors } from '@/constants/colors';
import { detectMoMoProvider, detectUgandaNetwork, networkLabel, toUgandaNationalNumber } from '@/utils/mobile-network';

/**
 * Switch the picker to the network the phone number belongs to.
 * Runs when the detected network changes or the agent moves from cash to mobile money,
 * so a manual override sticks until the number changes.
 */
export function useAutoSelectNetwork(
  phone: string,
  method: CollectionMethod,
  setMethod: (method: CollectionMethod) => void,
  enabled = true
) {
  const detected = detectMoMoProvider(phone);
  const isMobileMoney = method !== 'cash';

  useEffect(() => {
    if (enabled && isMobileMoney && detected && detected !== method) setMethod(detected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detected, isMobileMoney, enabled]);
}

/** Small line under the phone field showing which network the number is on */
export function NetworkHint({ phone, method }: { phone: string; method: CollectionMethod }) {
  if (method === 'cash') return null;
  const national = toUgandaNationalNumber(phone);
  if (national.length < 3) return null;

  const network = detectUgandaNetwork(phone);
  let tone: 'ok' | 'warn' | 'error';
  let icon: keyof typeof Ionicons.glyphMap;
  let text: string;

  if (network === 'lyca') {
    tone = 'error';
    icon = 'close-circle';
    text = 'Lyca Mobile number: it cannot receive MTN or Airtel prompts.';
  } else if (!network) {
    tone = 'warn';
    icon = 'help-circle';
    text = 'Network not recognised. Make sure the right network is selected.';
  } else if (network !== method) {
    tone = 'warn';
    icon = 'warning';
    text = `This is an ${networkLabel(network)} number but ${networkLabel(method)} is selected.`;
  } else {
    tone = 'ok';
    icon = 'checkmark-circle';
    text = `${networkLabel(network)} number`;
  }

  const color = tone === 'ok' ? Colors.success : tone === 'warn' ? Colors.warning : Colors.error;
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.text, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  text: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
});
