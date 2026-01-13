import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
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
import * as SecureStore from 'expo-secure-store';

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = useSessionStore((state) => state.status);
  const signIn = useSessionStore((state) => state.signIn);

  const isSubmitting = status === 'loading';

  const handleSubmit = async () => {
     console.log('=== HANDLE SUBMIT CALLED ===', username, password);
    setError(null);

    try {
      console.log('=== CALLING signIn FROM STORE ===');
      await signIn(username.trim(), password);
      console.log('=== signIn COMPLETED ===');
      
      // Store password directly as backup (in case store function doesn't work)
      console.log('=== STORING PASSWORD IN LOGIN SCREEN ===', password);
      await SecureStore.setItemAsync('emicon-stored-password', password);
      const verify = await SecureStore.getItemAsync('emicon-stored-password');
      console.log('=== PASSWORD STORED ===', verify ? 'YES' : 'NO', verify);
      
      // Check if app should be locked
      const isLocked = usePasswordLockStore.getState().isLocked;
      console.log('=== AFTER LOGIN - isLocked:', isLocked);
      
      if (isLocked) {
        // App is locked, don't navigate - lock screen will show
        console.log('=== APP IS LOCKED - STAYING ON LOGIN ===');
      } else {
        // App is unlocked, navigate to dashboard
        console.log('=== APP IS UNLOCKED - NAVIGATING TO DASHBOARD ===');
        router.replace('/(main)/(tabs)/dashboard');
      }
    } catch (err) {
      let message = err instanceof Error ? err.message : 'Unable to sign in. Please try again.';
      
      // Handle network errors with user-friendly messages
      if (message === 'NO_INTERNET' || message === 'No_INTERNET' || message.toLowerCase().includes('no_internet')) {
        message = 'No internet connection. Please check your network and try again.';
      } else if (message.toLowerCase().includes('network error') || message.toLowerCase().includes('network')) {
        message = 'Network error. Please check your internet connection and try again.';
      }
      
      setError(message);
    }
  };

  const isDisabled = isSubmitting || !username.trim() || !password;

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
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to manage your clients and commissions.</Text>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            placeholder="Enter your username"
            placeholderTextColor={Colors.textTertiary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            returnKeyType="next"
            editable={!isSubmitting}
          />
        </View>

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
              editable={!isSubmitting}
              onSubmitEditing={() => {
                if (!isDisabled) {
                  handleSubmit();
                }
              }}
            />
            <Pressable
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
              disabled={isSubmitting}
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
          {isSubmitting ? (
            <ActivityIndicator color={Colors.textInverse} />
          ) : (
            <Text style={styles.buttonText}>Sign In</Text>
          )}
        </Pressable>

        <View style={styles.forgotPasswordSection}>
          <Pressable
            style={styles.forgotPasswordLink}
            onPress={() => router.push('/(auth)/forgot-password')}
            disabled={isSubmitting}
          >
            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
          </Pressable>
        </View>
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
    width: 150,
    height: 80,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
  },
  subtitle: {
    fontSize: 16,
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
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: Colors.background,
    color: Colors.textPrimary,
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
  forgotPasswordSection: {
    marginTop: 12,
    gap: 8,
  },
  forgotPasswordLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.secondary,
  },
});


