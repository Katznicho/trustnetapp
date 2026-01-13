import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { CollectionDue } from '@/types';
import { getLoanCollectionsDue } from '@/services/customers';

type CollectionsState = {
  collections: CollectionDue[];
  isLoading: boolean;
  error: string | null;
  fetchCollectionsDue: () => Promise<void>;
  clearError: () => void;
};

// Helper to convert API CollectionDue to app CollectionDue
function collectionDataToCollection(collection: CollectionDue): CollectionDue {
  return {
    id: collection.id || collection.loanId || `collection-${Date.now()}`,
    customerId: collection.customerId,
    customerNo: collection.customerNo,
    customerName: collection.customerName || 'Unknown',
    loanId: collection.loanId,
    loanProduct: collection.loanProduct || '',
    dueAmount: collection.dueAmount || 0,
    dueDate: collection.dueDate,
    daysOverdue: collection.daysOverdue || 0,
  };
}

export const useCollectionsStore = create<CollectionsState>()(
  persist(
    (set) => ({
      collections: [],
      isLoading: false,
      error: null,
      fetchCollectionsDue: async () => {
        set({ isLoading: true, error: null });
        try {
          const collectionData = await getLoanCollectionsDue();
          const collections = collectionData.map(collectionDataToCollection);
          set({
            collections,
            isLoading: false,
          });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch collections due',
            isLoading: false,
          });
        }
      },
      clearError: () => set({ error: null }),
    }),
    {
      name: 'emicon-collections',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        collections: state.collections,
      }),
    }
  )
);

