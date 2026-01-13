import { usePasswordLockStore } from '@/store/passwordLockStore';
import { useSessionStore } from '@/store/sessionStore';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * Component that tracks user activity and updates lastActiveTime
 * This should be placed high in the component tree to catch all interactions
 */
export function ActivityTracker() {
  const setLastActiveTime = usePasswordLockStore((state) => state.setLastActiveTime);
  const dismissWarning = usePasswordLockStore((state) => state.dismissWarning);
  const showWarning = usePasswordLockStore((state) => state.showWarning);
  const status = useSessionStore((state) => state.status);
  const lastUpdateRef = useRef(0);

  useEffect(() => {
    // Only track if user is authenticated
    if (status !== 'authenticated') {
      return;
    }

    // Throttle updates to avoid too frequent updates (max once per second)
    const updateActivity = () => {
      const now = Date.now();
      if (now - lastUpdateRef.current > 1000) {
        if (AppState.currentState === 'active') {
          setLastActiveTime(now);
          lastUpdateRef.current = now;
          // If warning is showing, dismiss it when user interacts
          if (showWarning) {
            dismissWarning();
          }
        }
      }
    };

    // Listen to app state changes
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        // App became active, update activity time
        updateActivity();
      }
    });

    // Don't automatically update activity time - only update on actual app state changes
    // This allows the inactivity timer to work properly
    // Activity will be tracked through app state changes and user interactions elsewhere

    return () => {
      subscription.remove();
    };
  }, [status, setLastActiveTime, dismissWarning, showWarning]);

  return null;
}

