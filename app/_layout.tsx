import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ActivityTracker } from '@/components/activity-tracker';
import { AppStateListener } from '@/components/app-state-listener';
import { InactivityWarningScreen } from '@/components/inactivity-warning-screen';
import { NoInternetScreen } from '@/components/no-internet-screen';
import { PasswordLockScreen } from '@/components/password-lock-screen';
import { SessionHydrationGate } from '@/components/session-hydration-gate';
import { UpdateRequiredScreen } from '@/components/update-required-screen';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useNetworkStore } from '@/store/networkStore';
import { usePasswordLockStore } from '@/store/passwordLockStore';
import { useSessionStore } from '@/store/sessionStore';
import { useVersionStore } from '@/store/versionStore';

SplashScreen.preventAutoHideAsync().catch(() => {
  // splash screen already prevented or failed silently
});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const checkConnection = useNetworkStore((state) => state.checkConnection);
  const isConnected = useNetworkStore((state) => state.isConnected);
  const isInternetReachable = useNetworkStore((state) => state.isInternetReachable);
  const isLocked = usePasswordLockStore((state) => state.isLocked);
  const showWarning = usePasswordLockStore((state) => state.showWarning);
  const status = useSessionStore((state) => state.status);
  const checkAndShowWarning = usePasswordLockStore((state) => state.checkAndShowWarning);
  const isUpdateRequired = useVersionStore((state) => state.isUpdateRequired);
  const latestVersion = useVersionStore((state) => state.latestVersion);
  const appURL = useVersionStore((state) => state.appURL);
  const isCheckingVersion = useVersionStore((state) => state.isChecking);
  const checkVersion = useVersionStore((state) => state.checkVersion);

  useEffect(() => {
    // Check connection on mount
    checkConnection();

    // Poll network state every 2 seconds
    const interval = setInterval(() => {
      checkConnection();
    }, 2000);

    return () => {
      clearInterval(interval);
    };
  }, [checkConnection]);

  // Track previous lock state to detect unlock
  const prevIsLockedRef = useRef(isLocked);
  const prevShowWarningRef = useRef(showWarning);

  // Navigate to dashboard when unlocking (but NOT when just dismissing warning)
  useEffect(() => {
    if (prevIsLockedRef.current === true && isLocked === false && status === 'authenticated') {
      // App was just unlocked: back to the dashboard, or to setting a new password
      // if the agent is still on a temporary one
      const mustChangePassword = useSessionStore.getState().agent?.mustChangePassword;
      router.replace(mustChangePassword ? '/(main)/account/change-password' : '/(main)/(tabs)/dashboard');
    }
    prevIsLockedRef.current = isLocked;
  }, [isLocked, status]);

  // When warning is dismissed, ensure we don't navigate - user should stay on current screen
  useEffect(() => {
    // If warning was showing and now it's not, but user is still authenticated and not locked,
    // just let them continue on their current screen - don't navigate
    if (prevShowWarningRef.current === true && showWarning === false && status === 'authenticated' && !isLocked) {
      // Warning was dismissed - user should stay on current screen
      // Don't do any navigation here
    }
    prevShowWarningRef.current = showWarning;
  }, [showWarning, status, isLocked]);

  // Check app version when user is authenticated
  useEffect(() => {
    if (status === 'authenticated' && !isCheckingVersion && !latestVersion) {
      checkVersion();
    }
  }, [status, checkVersion, isCheckingVersion, latestVersion]);

  // Clear warning if user is not authenticated
  useEffect(() => {
    if (status !== 'authenticated' && showWarning) {
      usePasswordLockStore.getState().dismissWarning();
    }
  }, [status, showWarning]);

  // Check if app should show warning on mount (when app starts)
  // Only show warning if there was actual inactivity (not immediately after login)
  useEffect(() => {
    if (status === 'authenticated' && !isLocked && !showWarning && !isUpdateRequired) {
      // Only check for warning if not already locked or warning (prevents re-warning after dismiss)
      const timeout = setTimeout(() => {
        checkAndShowWarning();
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [status, checkAndShowWarning, isLocked, showWarning, isUpdateRequired]);

  // Show no internet screen if not connected
  // Wait for initial check to complete (isConnected !== null) before showing no internet screen
  const showNoInternet = isConnected === false || (isConnected === true && isInternetReachable === false);
  
  if (isConnected !== null && showNoInternet) {
    return (
      <SafeAreaProvider>
        <NoInternetScreen />
      </SafeAreaProvider>
    );
  }

  // Show update required screen if update is needed and user is authenticated
  const showUpdateRequired = status === 'authenticated' && isUpdateRequired && latestVersion && appURL;
  
  // Show inactivity warning screen if warning is active and user is authenticated (but not if update is required or locked)
  const showInactivityWarning = status === 'authenticated' && showWarning && !isLocked && !isUpdateRequired;
  
  // Show password lock screen if app is locked and user is authenticated (but not if update is required)
  const showLockScreen = status === 'authenticated' && isLocked && !isUpdateRequired;

  return (
    <SafeAreaProvider>
      <SessionHydrationGate>
        {showUpdateRequired ? (
          <UpdateRequiredScreen latestVersion={latestVersion} appURL={appURL} />
        ) : showLockScreen ? (
          <PasswordLockScreen />
        ) : (
          <>
            <ActivityTracker />
            <AppStateListener />
            <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
              <StatusBar style="auto" />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(main)" />
              </Stack>
            </ThemeProvider>
            {/* Show warning as a modal overlay so navigation state is preserved */}
            {showInactivityWarning && <InactivityWarningScreen />}
          </>
        )}
      </SessionHydrationGate>
    </SafeAreaProvider>
  );
}
