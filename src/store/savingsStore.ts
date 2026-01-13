import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SavingsCustomer } from '@/types';
import { getCurrentSavingsCustomers } from '@/services/customers';

type SavingsState = {
  customers: SavingsCustomer[];
  isLoading: boolean;
  error: string | null;
  fetchSavingsCustomers: () => Promise<void>;
  clearError: () => void;
};

// Helper to convert API SavingsCustomer to app SavingsCustomer
function savingsDataToSavings(savings: SavingsCustomer): SavingsCustomer {
  return {
    id: savings.id || savings.customerId || `savings-${Date.now()}`,
    customerId: savings.customerId || savings.id,
    customerNo: savings.customerNo,
    customerName: savings.customerName || 'Unknown',
    phoneNo: savings.phoneNo,
    phoneNumber: savings.phoneNumber || savings.phoneNo || '',
    savingsBalance: savings.savingsBalance || 0,
    accountType: savings.accountType || '',
  };
}

export const useSavingsStore = create<SavingsState>()(
  persist(
    (set) => ({
      customers: [],
      isLoading: false,
      error: null,
      fetchSavingsCustomers: async () => {
        set({ isLoading: true, error: null });
        try {
          const savingsData = await getCurrentSavingsCustomers();
          const customers = savingsData.map(savingsDataToSavings);
          set({
            customers,
            isLoading: false,
          });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch savings customers',
            isLoading: false,
          });
        }
      },
      clearError: () => set({ error: null }),
    }),
    {
      name: 'emicon-savings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        customers: state.customers,
      }),
    }
  )
);

