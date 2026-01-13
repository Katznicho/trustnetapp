import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';

// Inactivity timeout: 2 minutes (120000 ms) before showing warning
const INACTIVITY_TIMEOUT = 2 * 60 * 1000;

type PasswordLockState = {
  isLocked: boolean;
  showWarning: boolean;
  lastActiveTime: number | null;
  storedPassword: string | null;
  setLastActiveTime: (time: number) => void;
  setStoredPassword: (password: string) => void;
  verifyPassword: (password: string) => Promise<boolean>;
  checkAndShowWarning: () => boolean;
  dismissWarning: () => void;
  checkAndLock: () => boolean;
  unlock: () => void;
  lock: () => void;
  clearStoredPassword: () => void;
};

const secureStorage: StateStorage = {
  getItem: (name) => SecureStore.getItemAsync(name),
  setItem: (name, value) => SecureStore.setItemAsync(name, value),
  removeItem: (name) => SecureStore.deleteItemAsync(name),
};

export const usePasswordLockStore = create<PasswordLockState>()(
  persist(
    (set, get) => ({
      isLocked: false,
      showWarning: false,
      lastActiveTime: null,
      storedPassword: null,
      setLastActiveTime: (time: number) => {
        set({ lastActiveTime: time, isLocked: false, showWarning: false });
      },
      setStoredPassword: async (password: string) => {
        await SecureStore.setItemAsync('emicon-stored-password', password);
        set({ storedPassword: password });
      },
      verifyPassword: async (password: string) => {
        // Read from SecureStore directly (more reliable)
        const storedPassword = await SecureStore.getItemAsync('emicon-stored-password');
        return storedPassword !== null && storedPassword === password;
      },
      checkAndShowWarning: () => {
        const { lastActiveTime, isLocked, showWarning } = get();
        
        if (lastActiveTime === null) {
          // First time, set current time (fresh session)
          const now = Date.now();
          set({ lastActiveTime: now, isLocked: false, showWarning: false });
          return false;
        }
        
        // Don't check if already locked or warning already showing
        if (isLocked || showWarning) {
          return false;
        }
        
        const now = Date.now();
        const timeSinceLastActive = now - lastActiveTime;
        
        // If lastActiveTime is extremely old (more than 24 hours), treat as fresh session
        // This prevents locking immediately after a fresh login or app reinstall
        const ONE_DAY = 24 * 60 * 60 * 1000;
        if (timeSinceLastActive > ONE_DAY) {
          // Reset to now - this is likely a fresh login or app restart
          set({ lastActiveTime: now, isLocked: false, showWarning: false });
          return false;
        }
        
        // Show warning after 2 minutes of inactivity
        if (timeSinceLastActive >= INACTIVITY_TIMEOUT) {
          set({ showWarning: true });
          return true;
        }
        
        return false;
      },
      dismissWarning: () => {
        set({ showWarning: false, lastActiveTime: Date.now() });
      },
      checkAndLock: () => {
        const { lastActiveTime, isLocked, showWarning } = get();
        
        // Only lock if warning is showing (this is called from the warning screen countdown)
        if (showWarning && !isLocked) {
          set({ isLocked: true, showWarning: false });
          return true;
        }
        
        return false;
      },
      unlock: () => {
        set({ isLocked: false, showWarning: false, lastActiveTime: Date.now() });
      },
      lock: () => {
        set({ isLocked: true, showWarning: false });
      },
      clearStoredPassword: async () => {
        await SecureStore.deleteItemAsync('emicon-stored-password');
        set({ storedPassword: null });
      },
    }),
    {
      name: 'emicon-password-lock',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        lastActiveTime: state.lastActiveTime,
        isLocked: state.isLocked,
        showWarning: state.showWarning,
        storedPassword: state.storedPassword,
      }),
    }
  )
);

