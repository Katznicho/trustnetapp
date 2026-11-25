import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';

export type CardTone = 'navy' | 'blue' | 'green' | 'amber' | 'red' | 'neutral';

export const toneColors: Record<CardTone, { fg: string; bg: string }> = {
  navy: { fg: Colors.primary, bg: '#E6EBF4' },
  blue: { fg: Colors.secondary, bg: Colors.infoLight },
  green: { fg: '#047857', bg: Colors.successLight },
  amber: { fg: '#B45309', bg: Colors.warningLight },
  red: { fg: '#B91C1C', bg: Colors.errorLight },
  neutral: { fg: Colors.textTertiary, bg: '#EEF2F6' },
};

type SummaryCardProps = {
  title: string;
  value: string;
  helperText?: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: CardTone;
  onPress?: () => void;
};

export function SummaryCard({ title, value, helperText, icon, tone = 'navy', onPress }: SummaryCardProps) {
  const colors = toneColors[tone];

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title}: ${value}`}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.bg }]}>
        <Ionicons name={icon} size={18} color={colors.fg} />
      </View>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {helperText ? (
        <Text style={styles.helper} numberOfLines={1}>
          {helperText}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: Colors.primary,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pressed: {
    backgroundColor: '#F4F7FB',
    transform: [{ scale: 0.98 }],
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  value: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  title: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  helper: {
    marginTop: 6,
    fontSize: 12,
    color: Colors.textTertiary,
  },
});
