import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Colors } from '@/constants/colors';
import { usePasswordLockStore } from '@/store/passwordLockStore';
import { useSessionStore } from '@/store/sessionStore';

const MAX_ATTEMPTS = 3;

export function PasswordLockScreen() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);

  const agent = useSessionStore((state) => state.agent);
  const status = useSessionStore((state) => state.status);
  const signOut = useSessionStore((state) => state.signOut);
  const unlock = usePasswordLockStore((state) => state.unlock);
  const verifyPassword = usePasswordLockStore((state) => state.verifyPassword);

  const handleSubmit = async () => {
    if (!password.trim()) {
      setError('Please enter your password');
      return;
    }

    setError(null);
    setIsVerifying(true);

    // Simple password comparison - no backend call
    const stored = await SecureStore.getItemAsync('emicon-stored-password');
    const isValid = stored !== null && stored === password;
    
    if (isValid) {
      // Password is correct, unlock the app and reset attempts
      setFailedAttempts(0);
      unlock();
      setPassword(''); // Clear password field
      // Don't navigate - let the root layout handle the transition naturally
    } else {
      // Password is wrong, increment failed attempts
      const newAttempts = failedAttempts + 1;
      setFailedAttempts(newAttempts);
      
      if (newAttempts >= MAX_ATTEMPTS) {
        // Maximum attempts reached, sign out
        setIsVerifying(false);
        setPassword('');
        await signOut();
        router.replace('/(auth)/login');
      } else {
        // Show error with remaining attempts
        const remainingAttempts = MAX_ATTEMPTS - newAttempts;
        setError(`Invalid password. ${remainingAttempts} attempt${remainingAttempts > 1 ? 's' : ''} remaining.`);
        setPassword(''); // Clear password field for retry
        setIsVerifying(false);
      }
      return;
    }
    
    setIsVerifying(false);
  };

  const isDisabled = isVerifying || !password.trim();

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.select({ ios: 'padding', android: undefined })}
      keyboardVerticalOffset={Platform.select({ ios: 0, android: 20 })}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
        <View style={styles.logoContainer}>
          <Image
            source={require('@/assets/icons/web/icon-512.png')}
            style={styles.logo}
            contentFit="contain"
          />
        </View>
        <Text style={styles.title}>App Locked</Text>
        <Text style={styles.subtitle}>
          For your security, please enter your password to continue.
        </Text>

        {agent && (
          <View style={styles.userInfo}>
            <Ionicons name="person" size={16} color={Colors.textSecondary} />
            <Text style={styles.userInfoText}>{agent.name || agent.username}</Text>
          </View>
        )}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordInputContainer}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={Colors.textTertiary}
              secureTextEntry={!showPassword}
              keyboardType="number-pad"
              style={styles.passwordInput}
              returnKeyType="done"
              editable={!isVerifying}
              autoFocus
              onSubmitEditing={() => {
                if (!isDisabled) {
                  handleSubmit();
                }
              }}
            />
            <Pressable
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
              disabled={isVerifying}
            >
              <Ionicons
                name={showPassword ? 'eye-off' : 'eye'}
                size={20}
                color={Colors.textTertiary}
              />
            </Pressable>
          </View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [
            styles.button,
            isDisabled && styles.buttonDisabled,
            pressed && !isDisabled && styles.buttonPressed,
          ]}
          onPress={handleSubmit}
          disabled={isDisabled}
        >
          {isVerifying ? (
            <ActivityIndicator color={Colors.textInverse} />
          ) : (
            <Text style={styles.buttonText}>Unlock</Text>
          )}
        </Pressable>

        <Pressable
          style={styles.logoutButton}
          onPress={async () => {
            await signOut();
            router.replace('/(auth)/login');
          }}
          disabled={isVerifying}
        >
          <Text style={styles.logoutButtonText}>Sign Out</Text>
        </Pressable>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 24,
  },
  card: {
    padding: 24,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    gap: 16,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  logo: {
    width: 120,
    height: 64,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  userInfoText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  formGroup: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    backgroundColor: Colors.background,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  eyeButton: {
    padding: 12,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 10,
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
  logoutButton: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.error,
  },
});



