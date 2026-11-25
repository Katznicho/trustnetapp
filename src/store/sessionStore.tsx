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
        try {
          set({ status: 'loading' });
          const { token, agent } = await login({ username, password });
          set({
            token,
            agent,
            status: 'authenticated',
          });
          
          // Store password directly in SecureStore
          await SecureStore.setItemAsync('emicon-stored-password', password);
          
          // Verify it was stored
          const stored = await SecureStore.getItemAsync('emicon-stored-password');
          
          // Force unlock immediately - clear any persisted lock state
          usePasswordLockStore.setState({ isLocked: false, lastActiveTime: Date.now() });
        } catch (error) {
          // Reset status on error so loading stops
          set({ status: 'unauthenticated' });
          throw error; // Re-throw so login screen can show error message
        }
      },
      signOut: async () => {
        // Clear all SecureStore items first
        await SecureStore.deleteItemAsync('emicon-session');
        await SecureStore.deleteItemAsync('emicon-stored-password');
        await SecureStore.deleteItemAsync('emicon-password-lock');
        
        // Clear password lock state and force unlock
        const { clearStoredPassword } = usePasswordLockStore.getState();
        await clearStoredPassword();
        usePasswordLockStore.setState({ isLocked: false, showWarning: false, lastActiveTime: null });
        
        // Clear version check state
        useVersionStore.getState().clearVersionCheck();
        
        // Clear all state last
        set({
          agent: null,
          token: null,
          status: 'unauthenticated',
        });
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
        return (state, error) => {
          if (error) {
            // Force hydration even on error
            state?.setHydrated();
          } else {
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

