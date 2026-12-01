import { Alert } from 'react-native';

/**
 * Uganda mobile network detection by number prefix.
 *
 * Rules mirror marzPay's PhoneProviderDetectionService (used in production for
 * real MTN/Airtel collections):
 *   MTN    : 076, 077, 078, 079, 031, 039
 *   Airtel : 070, 071, 073, 074, 075
 *   Lyca   : 072 (cannot receive MTN/Airtel mobile money prompts)
 * Anything else is unknown: we never guess, the agent picks manually.
 */
export type UgandaNetwork = 'mtn' | 'airtel' | 'lyca';
export type MoMoProvider = 'mtn' | 'airtel';

const MTN_PREFIXES = ['76', '77', '78', '79', '31', '39'];
const AIRTEL_PREFIXES = ['70', '71', '73', '74', '75'];
const LYCA_PREFIXES = ['72'];

/** Reduce any input (+256 7.., 2567.., 07.., 7..) to the national number without leading 0 */
export function toUgandaNationalNumber(input: string): string {
  let digits = (input ?? '').replace(/\D/g, '');
  if (digits.startsWith('256')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 9);
}

export function detectUgandaNetwork(phone: string): UgandaNetwork | null {
  const national = toUgandaNationalNumber(phone);
  if (national.length < 2) return null;
  const prefix = national.slice(0, 2);
  if (MTN_PREFIXES.includes(prefix)) return 'mtn';
  if (AIRTEL_PREFIXES.includes(prefix)) return 'airtel';
  if (LYCA_PREFIXES.includes(prefix)) return 'lyca';
  return null;
}

/** Network that can receive an MTN/Airtel prompt, or null (Lyca/unknown) */
export function detectMoMoProvider(phone: string): MoMoProvider | null {
  const network = detectUgandaNetwork(phone);
  return network === 'mtn' || network === 'airtel' ? network : null;
}

export function networkLabel(network: UgandaNetwork): string {
  if (network === 'mtn') return 'MTN MoMo';
  if (network === 'airtel') return 'Airtel Money';
  return 'Lyca Mobile';
}

/**
 * Final check right before sending a prompt. Resolves with the provider to use,
 * or null if the send should not happen (agent cancelled or number unsupported).
 *  - Lyca number            -> blocked with an explanation
 *  - network/method mismatch -> agent chooses: switch, send anyway, or cancel
 *  - unknown prefix          -> sent with the agent's chosen provider
 */
export function confirmMoMoProvider(selected: MoMoProvider, phone: string): Promise<MoMoProvider | null> {
  const network = detectUgandaNetwork(phone);

  if (network === 'lyca') {
    Alert.alert(
      'Number not supported',
      'This is a Lyca Mobile number. Lyca numbers cannot receive MTN MoMo or Airtel Money prompts. Use the customer\'s MTN or Airtel number.'
    );
    return Promise.resolve(null);
  }

  if (!network || network === selected) {
    return Promise.resolve(selected);
  }

  return new Promise((resolve) => {
    Alert.alert(
      'Check the network',
      `This looks like an ${networkLabel(network)} number, but ${networkLabel(selected)} is selected. ` +
        `The customer will not receive the prompt if the network is wrong.`,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: `Send via ${networkLabel(selected)}`, onPress: () => resolve(selected) },
        { text: `Use ${networkLabel(network)}`, style: 'default', onPress: () => resolve(network) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });
}
