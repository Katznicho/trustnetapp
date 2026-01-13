import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { ReactNode, useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';

import { login } from '@/services/auth';
import { Agent } from '@/types';
import { usePasswordLockStore } from './passwordLockStore';
import { useVersionStore } from './versionStore';

type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

type SessionState = {
  agent: Agent | null;
  token: string | null;
  status: SessionStatus;
  isHydrated: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setHydrated: () => void;
};

const secureStorage: StateStorage = {
  getItem: (name) => SecureStore.getItemAsync(name),
  setItem: (name, value) => SecureStore.setItemAsync(name, value),
  removeItem: (name) => SecureStore.deleteItemAsync(name),
};

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      agent: null,
      token: null,
      status: 'loading',
      isHydrated: false,
      setHydrated: () =>
        set((state) => ({
          isHydrated: true,
          status: state.agent ? 'authenticated' : 'unauthenticated',
        })),
      signIn: async (username: string, password: string) => {
        console.warn('SIGN IN START', username, password);
        try {
          set({ status: 'loading' });
          console.warn('CALLING LOGIN API');
          const { token, agent } = await login({ username, password });
          console.warn('LOGIN API SUCCESS');
          set({
            token,
            agent,
            status: 'authenticated',
          });
          
          // Store password directly in SecureStore
          console.warn('STORING PASSWORD', password);
          await SecureStore.setItemAsync('emicon-stored-password', password);
          console.warn('PASSWORD SAVED TO SECURESTORE');
          
          // Verify it was stored
          const stored = await SecureStore.getItemAsync('emicon-stored-password');
          console.warn('PASSWORD VERIFICATION', stored ? 'YES' : 'NO', stored);
          
          // Force unlock immediately - clear any persisted lock state
          usePasswordLockStore.setState({ isLocked: false, lastActiveTime: Date.now() });
          console.warn('APP UNLOCKED - SIGN IN COMPLETE');
        } catch (error) {
          // Reset status on error so loading stops
          set({ status: 'unauthenticated' });
          throw error; // Re-throw so login screen can show error message
        }
      },
      signOut: async () => {
        console.log('=== SIGN OUT CALLED ===');
        // Clear all SecureStore items first
        console.log('=== CLEARING SECURESTORE ===');
        await SecureStore.deleteItemAsync('emicon-session');
        await SecureStore.deleteItemAsync('emicon-stored-password');
        await SecureStore.deleteItemAsync('emicon-password-lock');
        console.log('=== SECURESTORE CLEARED ===');
        
        // Clear password lock state and force unlock
        console.log('=== CLEARING PASSWORD LOCK STATE ===');
        const { clearStoredPassword } = usePasswordLockStore.getState();
        await clearStoredPassword();
        usePasswordLockStore.setState({ isLocked: false, showWarning: false, lastActiveTime: null });
        console.log('=== PASSWORD LOCK STATE CLEARED ===');
        
        // Clear version check state
        useVersionStore.getState().clearVersionCheck();
        
        // Clear all state last
        console.log('=== CLEARING SESSION STATE ===');
        set({
          agent: null,
          token: null,
          status: 'unauthenticated',
        });
        console.log('=== SIGN OUT COMPLETE ===');
      },
    }),
    {
      name: 'emicon-session',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        agent: state.agent,
        token: state.token,
      }),
      onRehydrateStorage: () => {
        console.warn('=== SESSION STORE: Starting hydration ===');
        return (state, error) => {
          if (error) {
            console.warn('=== SESSION STORE: Hydration error ===', error);
            // Force hydration even on error
            state?.setHydrated();
          } else {
            console.warn('=== SESSION STORE: Hydration complete ===', state?.agent ? 'authenticated' : 'unauthenticated');
            state?.setHydrated();
          }
        };
      },
    }
  )
);

export function SessionHydrationGate({ children }: { children: ReactNode }) {
  const isHydrated = useSessionStore((store) => store.isHydrated);

  useEffect(() => {
    if (isHydrated) {
      SplashScreen.hideAsync().catch(() => {
        // noop - splash screen already hidden or fails silently
      });
    }
  }, [isHydrated]);

  if (!isHydrated) {
    return null;
  }

  return children;
}

