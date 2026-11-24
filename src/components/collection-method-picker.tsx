import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';

export type CollectionMethod = 'cash' | 'airtel' | 'mtn';

const METHODS: { value: CollectionMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'airtel', label: 'Airtel Money' },
  { value: 'mtn', label: 'MTN MoMo' },
];

type Props = {
  value: CollectionMethod;
  onChange: (value: CollectionMethod) => void;
  disabled?: boolean;
};

export function CollectionMethodPicker({ value, onChange, disabled }: Props) {
  return (
    <View style={styles.row}>
      {METHODS.map((method) => {
        const selected = value === method.value;
        return (
          <Pressable
            key={method.value}
            onPress={() => onChange(method.value)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.chipSelected,
              pressed && !disabled && styles.chipPressed,
              disabled && styles.chipDisabled,
            ]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
              {method.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: Colors.surface,
    alignItems: 'center',
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipPressed: {
    opacity: 0.85,
  },
  chipDisabled: {
    opacity: 0.6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  chipTextSelected: {
    color: Colors.textInverse,
  },
});
