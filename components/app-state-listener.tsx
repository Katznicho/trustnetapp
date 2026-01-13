import { usePasswordLockStore } from '@/store/passwordLockStore';
import { useSessionStore } from '@/store/sessionStore';
import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';

export function AppStateListener() {
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const checkAndShowWarning = usePasswordLockStore((state) => state.checkAndShowWarning);
  const setLastActiveTime = usePasswordLockStore((state) => state.setLastActiveTime);
  const showWarning = usePasswordLockStore((state) => state.showWarning);
  const agent = useSessionStore((state) => state.agent);
  const status = useSessionStore((state) => state.status);

  useEffect(() => {
    // Only monitor if user is authenticated
    if (status !== 'authenticated' || !agent) {
      return;
    }

    // Set initial active time when component mounts
    setLastActiveTime(Date.now());

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App has come to the foreground
        // Check if we should show warning based on inactivity
        // Don't show warning if app was just brought to foreground
        // Only check if we've been inactive for 2+ minutes
        checkAndShowWarning();
      } else if (nextAppState.match(/inactive|background/)) {
        // App has gone to the background
        // Record the time when app went to background
        setLastActiveTime(Date.now());
      }

      appState.current = nextAppState;
    });

    // Periodically check if we should show warning due to inactivity
    // Check every 5 seconds to avoid too frequent checks
    const checkInterval = setInterval(() => {
      if (AppState.currentState === 'active' && !showWarning) {
        // Only check if warning is not already showing
        checkAndShowWarning();
      }
    }, 5000); // Check every 5 seconds

    return () => {
      subscription.remove();
      clearInterval(checkInterval);
    };
  }, [status, agent, checkAndShowWarning, setLastActiveTime, showWarning]);

  return null;
}



