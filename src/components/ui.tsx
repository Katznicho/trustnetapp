import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';

import { Colors } from '@/constants/colors';

type IoniconName = keyof typeof Ionicons.glyphMap;

export const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';

/* ------------------------------------------------------------------ */
/* Avatar: photo when available, initials otherwise                    */
/* ------------------------------------------------------------------ */

export function Avatar({
  name,
  photo,
  size = 44,
  backgroundColor = '#E6EBF4',
  textColor = Colors.primary,
  style,
}: {
  name: string;
  photo?: string | null;
  size?: number;
  backgroundColor?: string;
  textColor?: string;
  style?: ViewStyle;
}) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showPhoto = !!photo && failedUri !== photo;
  const dims = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[ui.avatar, dims, { backgroundColor }, style]}>
      {showPhoto ? (
        <Image
          source={{ uri: photo }}
          style={dims}
          contentFit="cover"
          transition={150}
          onError={() => setFailedUri(photo)}
          accessibilityLabel={`${name} photo`}
        />
      ) : (
        <Text style={{ color: textColor, fontSize: Math.round(size * 0.36), fontWeight: '700' }}>{getInitials(name)}</Text>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control                                                   */
/* ------------------------------------------------------------------ */

type SegmentOption<T extends string> = { value: T; label: string; count?: number };

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: ViewStyle;
}) {
  return (
    <View style={[ui.segmented, style]} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[ui.segment, active && ui.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[ui.segmentText, active && ui.segmentTextActive]} numberOfLines={1}>
              {option.label}
            </Text>
            {typeof option.count === 'number' ? (
              <View style={[ui.segmentCount, active && ui.segmentCountActive]}>
                <Text style={[ui.segmentCountText, active && ui.segmentCountTextActive]}>{option.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Search bar                                                          */
/* ------------------------------------------------------------------ */

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  style,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  style?: ViewStyle;
}) {
  return (
    <View style={[ui.search, style]}>
      <Ionicons name="search" size={18} color={Colors.textTertiary} />
      <TextInput
        style={ui.searchInput}
        placeholder={placeholder}
        placeholderTextColor={Colors.textTertiary}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Empty / error / loading state                                       */
/* ------------------------------------------------------------------ */

export function StateView({
  icon,
  title,
  message,
  tone = 'neutral',
  loading,
  action,
}: {
  icon?: IoniconName;
  title?: string;
  message?: string;
  tone?: 'neutral' | 'error';
  loading?: boolean;
  action?: { label: string; onPress: () => void };
}) {
  if (loading) {
    return (
      <View style={ui.state}>
        <ActivityIndicator size="large" color={Colors.primary} />
        {message ? <Text style={ui.stateMessage}>{message}</Text> : null}
      </View>
    );
  }
  const isError = tone === 'error';
  return (
    <View style={ui.state}>
      {icon ? (
        <View style={[ui.stateIcon, { backgroundColor: isError ? Colors.errorLight : '#E6EBF4' }]}>
          <Ionicons name={icon} size={26} color={isError ? Colors.error : Colors.primary} />
        </View>
      ) : null}
      {title ? <Text style={ui.stateTitle}>{title}</Text> : null}
      {message ? <Text style={ui.stateMessage}>{message}</Text> : null}
      {action ? (
        <Pressable
          onPress={action.onPress}
          style={({ pressed }) => [ui.stateButton, pressed && { opacity: 0.85 }]}
        >
          <Text style={ui.stateButtonText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Primary button                                                      */
/* ------------------------------------------------------------------ */

export function PrimaryButton({
  label,
  icon,
  onPress,
  compact,
  style,
}: {
  label: string;
  icon?: IoniconName;
  onPress: () => void;
  compact?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        ui.primaryButton,
        compact && ui.primaryButtonCompact,
        pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
        style,
      ]}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={Colors.textInverse} /> : null}
      <Text style={[ui.primaryButtonText, compact && { fontSize: 14 }]}>{label}</Text>
    </Pressable>
  );
}

export const cardShadow = {
  shadowColor: Colors.primary,
  shadowOpacity: 0.05,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;

const ui = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    backgroundColor: '#E9EEF5',
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segmentActive: {
    backgroundColor: Colors.surface,
    shadowColor: Colors.primary,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textTertiary,
  },
  segmentTextActive: {
    color: Colors.primary,
  },
  segmentCount: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(10,35,81,0.08)',
    alignItems: 'center',
  },
  segmentCountActive: {
    backgroundColor: Colors.primary,
  },
  segmentCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textTertiary,
  },
  segmentCountTextActive: {
    color: Colors.textInverse,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  state: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    paddingHorizontal: 32,
    gap: 8,
  },
  stateIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  stateMessage: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  stateButton: {
    marginTop: 10,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  stateButtonText: {
    color: Colors.textInverse,
    fontWeight: '600',
    fontSize: 15,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  primaryButtonCompact: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  primaryButtonText: {
    color: Colors.textInverse,
    fontSize: 15,
    fontWeight: '600',
  },
});
