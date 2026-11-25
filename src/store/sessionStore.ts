import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';

import { login } from '@/services/auth';
import { useProfileStore } from '@/store/profileStore';
import { Agent } from '@/types';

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
        set({ status: 'loading' });
        try {
          const { token, agent } = await login({ username, password });
          set({
            token,
            agent,
            status: 'authenticated',
          });
        } catch (error) {
          // Reset status on error so loading stops
          set({ status: 'unauthenticated' });
          throw error; // Re-throw so login screen can show error message
        }
      },
      signOut: async () => {
        useProfileStore.getState().reset();
        set({
          agent: null,
          token: null,
          status: 'unauthenticated',
        });
        await SecureStore.deleteItemAsync('emicon-session');
      },
    }),
    {
      name: 'emicon-session',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        agent: state.agent,
        token: state.token,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
