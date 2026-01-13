import { ReactNode } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_PADDING = 20; // Container padding
const CARD_GAP = 14; // Gap between cards
const CARD_WIDTH = (SCREEN_WIDTH - CARD_PADDING * 2 - CARD_GAP) / 2;

type SummaryCardProps = {
  title: string;
  value: ReactNode;
  helperText?: string;
  onPress?: () => void;
};

export function SummaryCard({ title, value, helperText, onPress }: SummaryCardProps) {
  const content = (
    <>
      <Text style={styles.title}>{title}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text 
          style={styles.value}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {value}
        </Text>
      ) : (
        value
      )}
      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        style={({ pressed }) => [
          styles.container,
          styles.pressable,
          pressed && styles.pressed,
        ]}
        onPress={onPress}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.container}>{content}</View>;
}

const styles = StyleSheet.create({
  container: {
    width: CARD_WIDTH,
    padding: 18,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    gap: 10,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  pressable: {
    // Additional styles for pressable cards
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  value: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  helper: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
});


