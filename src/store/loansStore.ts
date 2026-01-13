import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getAgentLoans, getAllLoans } from '@/services/customers';
import { Loan } from '@/types';

type LoansState = {
  loans: Loan[];
  allLoans: Loan[];
  isLoading: boolean;
  isLoadingAll: boolean;
  error: string | null;
  fetchLoans: (agentId: string) => Promise<void>;
  fetchAllLoans: () => Promise<void>;
  clearError: () => void;
};

// Helper to convert API Loan to app Loan - preserve all original fields
function loanDataToLoan(loan: any): Loan {
  // Preserve ALL original fields from API, just add computed fields if needed
  return {
    ...loan, // Preserve all original fields: loanNo, Interest, balance, loanProductName, etc.
    id: loan.id || loan.loanNo || loan.loanId || `loan-${Date.now()}`,
    loanId: loan.loanId || loan.loanNo || loan.id,
  };
}

export const useLoansStore = create<LoansState>()(
  persist(
    (set) => ({
      loans: [],
      allLoans: [],
      isLoading: false,
      isLoadingAll: false,
      error: null,
      fetchLoans: async (agentId: string) => {
        set({ isLoading: true, error: null });
        try {
          const loanData = await getAgentLoans(agentId);
          const loans = loanData.map(loanDataToLoan);
          set({
            loans,
            isLoading: false,
          });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch loans',
            isLoading: false,
          });
        }
      },
      fetchAllLoans: async () => {
        set({ isLoadingAll: true, error: null });
        try {
          const loanData = await getAllLoans();
          const allLoans = loanData.map(loanDataToLoan);
          set({
            allLoans,
            isLoadingAll: false,
          });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch all loans',
            isLoadingAll: false,
          });
        }
      },
      clearError: () => set({ error: null }),
    }),
    {
      name: 'emicon-loans',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        loans: state.loans,
        allLoans: state.allLoans,
      }),
    }
  )
);

