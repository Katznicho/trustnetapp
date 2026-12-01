import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { Colors } from '@/constants/colors';
import { changePassword } from '@/services/auth';
import { useSessionStore } from '@/store/sessionStore';

const MIN_LENGTH = 6;

type PasswordFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  editable: boolean;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  error?: string | null;
};

function PasswordField({
  label,
  value,
  onChangeText,
  placeholder,
  editable,
  returnKeyType = 'next',
  onSubmitEditing,
  error,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.formGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrapper, error ? styles.inputWrapperError : null]}>
        <Ionicons name="lock-closed-outline" size={18} color={Colors.textTertiary} style={styles.inputIcon} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.textTertiary}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={8}
          style={styles.eyeButton}
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        >
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.textTertiary} />
        </Pressable>
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

function Requirement({ met, label }: { met: boolean; label: string }) {
  return (
    <View style={styles.requirement}>
      <Ionicons
        name={met ? 'checkmark-circle' : 'ellipse-outline'}
        size={16}
        color={met ? Colors.success : Colors.textTertiary}
      />
      <Text style={[styles.requirementText, met && styles.requirementMet]}>{label}</Text>
    </View>
  );
}

export default function ChangePasswordScreen() {
  const agent = useSessionStore((state) => state.agent);
  // Signed in with a temporary password: they can't leave this screen until they set a new one
  const isForced = !!agent?.mustChangePassword;
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const longEnough = newPassword.length >= MIN_LENGTH;
  const differsFromCurrent = newPassword.length > 0 && newPassword !== currentPassword;
  const matches = confirmPassword.length > 0 && newPassword === confirmPassword;
  const mismatchError = confirmPassword.length > 0 && !matches ? 'Passwords do not match' : null;

  const canSubmit = !isSubmitting && currentPassword.length > 0 && longEnough && differsFromCurrent && matches;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const { message } = await changePassword({
        username: agent?.username ?? '',
        currentPassword,
        newPassword,
        confirmPassword,
      });

      // Keep the lock screen in step with the new password
      await SecureStore.setItemAsync('emicon-stored-password', newPassword);

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      if (isForced) {
        useSessionStore.setState((state) => ({
          agent: state.agent ? { ...state.agent, mustChangePassword: false } : null,
        }));
        Alert.alert('Password Set', `${message} Use your new password the next time you sign in.`, [
          { text: 'Continue', onPress: () => router.replace('/(main)/(tabs)/dashboard') },
        ]);
        return;
      }

      Alert.alert('Password Changed', `${message} Use your new password the next time you sign in.`, [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAwareForm
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {isForced ? (
        <Stack.Screen options={{ title: 'Set New Password', headerBackVisible: false, gestureEnabled: false }} />
      ) : null}
      <View style={styles.intro}>
        <View style={styles.introIcon}>
          <Ionicons name="shield-checkmark-outline" size={28} color={Colors.secondary} />
        </View>
        <Text style={styles.title}>{isForced ? 'Set a new password' : 'Update your password'}</Text>
        <Text style={styles.subtitle}>
          {isForced
            ? 'You signed in with a temporary password. Enter it as your current password, then choose a new one to continue.'
            : 'For your security, confirm your current password before choosing a new one.'}
        </Text>
      </View>

      <View style={styles.card}>
        <PasswordField
          label="Current Password"
          value={currentPassword}
          onChangeText={(t) => {
            setCurrentPassword(t);
            setError(null);
          }}
          placeholder="Enter current password"
          editable={!isSubmitting}
        />

        <View style={styles.divider} />

        <PasswordField
          label="New Password"
          value={newPassword}
          onChangeText={(t) => {
            setNewPassword(t);
            setError(null);
          }}
          placeholder="Enter new password"
          editable={!isSubmitting}
        />

        <PasswordField
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={(t) => {
            setConfirmPassword(t);
            setError(null);
          }}
          placeholder="Re-enter new password"
          editable={!isSubmitting}
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          error={mismatchError}
        />

        <View style={styles.requirements}>
          <Requirement met={longEnough} label={`At least ${MIN_LENGTH} characters`} />
          <Requirement met={differsFromCurrent} label="Different from current password" />
          <Requirement met={matches} label="Both new passwords match" />
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          !canSubmit && styles.buttonDisabled,
          pressed && canSubmit && styles.buttonPressed,
        ]}
        onPress={handleSubmit}
        disabled={!canSubmit}
      >
        {isSubmitting ? (
          <ActivityIndicator color={Colors.textInverse} />
        ) : (
          <Text style={styles.buttonText}>Change Password</Text>
        )}
      </Pressable>

      <Pressable
        style={styles.forgotLink}
        disabled={isSubmitting}
        onPress={() =>
          Alert.alert(
            'Forgot your password?',
            'Sign out and use "Forgot Password" on the sign-in screen to reset it with an OTP.',
          )
        }
      >
        <Text style={styles.forgotText}>Forgot your current password?</Text>
      </Pressable>
    </KeyboardAwareForm>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  intro: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 6,
  },
  introIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.infoLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 16,
    gap: 16,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
  },
  formGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    backgroundColor: Colors.background,
  },
  inputWrapperError: {
    borderColor: Colors.error,
  },
  inputIcon: {
    marginLeft: 12,
  },
  input: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  eyeButton: {
    padding: 12,
  },
  fieldError: {
    fontSize: 12,
    color: Colors.error,
  },
  requirements: {
    gap: 6,
    paddingTop: 4,
  },
  requirement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  requirementText: {
    fontSize: 13,
    color: Colors.textTertiary,
  },
  requirementMet: {
    color: Colors.textSecondary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: Colors.errorLight,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    color: Colors.error,
  },
  button: {
    paddingVertical: 15,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  buttonDisabled: {
    backgroundColor: Colors.borderDark,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: Colors.textInverse,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  forgotLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  forgotText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.secondary,
  },
});
