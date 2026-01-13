import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { Client } from '@/types';
import { getAgentCustomers, getCustomers, createCustomer, Customer } from '@/services/customers';

type NewClient = Pick<Client, 'name' | 'phoneNumber'> & {
  email?: string;
  address?: string;
  nationalId?: string;
  idType?: 'national_id' | 'passport' | 'driving_license';
  idImages?: {
    front: string;
    back?: string;
  };
};

type ClientsState = {
  clients: Client[];
  allClients: Client[];
  isLoading: boolean;
  isLoadingAll: boolean;
  error: string | null;
  totalClients: number;
  fetchClients: (agentId: string) => Promise<void>;
  fetchAllClients: () => Promise<void>;
  addClient: (payload: NewClient, agentId: string) => Promise<Client>;
  clearError: () => void;
};

// Helper to convert API Customer to Client
function customerToClient(customer: Customer): Client {
  // Combine firstName and otherNames if available, otherwise fallback to other name fields
  let name = 'Unknown';
  if (customer.firstName && customer.otherNames) {
    name = `${customer.firstName.trim()} ${customer.otherNames.trim()}`.trim();
  } else if (customer.firstName) {
    name = customer.firstName.trim();
  } else if (customer.otherNames) {
    name = customer.otherNames.trim();
  } else {
    name = customer.name || customer.fullName || customer.customerName || 'Unknown';
  }
  
  return {
    id: customer.id || customer.customerNo || `client-${Date.now()}`,
    name: name,
    phoneNumber: customer.phoneNo || customer.phoneNumber || '',
    loanProduct: customer.loanProduct || customer.productName || '',
    onboardedAt: customer.createdAt || customer.onboardedAt || new Date().toISOString(),
    email: customer.email,
    address: customer.address,
    nationalId: customer.nationalId,
    customerNo: customer.customerNo,
  };
}

export const useClientsStore = create<ClientsState>()(
  persist(
    (set, get) => ({
      clients: [],
      allClients: [],
      isLoading: false,
      isLoadingAll: false,
      error: null,
      totalClients: 0,
      fetchClients: async (agentId: string) => {
        set({ isLoading: true, error: null });
        try {
          const customers = await getAgentCustomers(agentId);
          const clients = customers.map(customerToClient);
          set({
            clients,
            totalClients: clients.length,
            isLoading: false,
          });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch clients',
            isLoading: false,
          });
        }
      },
      fetchAllClients: async () => {
        set({ isLoadingAll: true, error: null });
        try {
          const customers = await getCustomers();
          const allClients = customers.map(customerToClient);
          set({
            allClients,
            isLoadingAll: false,
          });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch all clients',
            isLoadingAll: false,
          });
        }
      },
      addClient: async (payload: NewClient, agentId: string) => {
        set({ isLoading: true, error: null });
        try {
          const customer = await createCustomer(
            {
              fullName: payload.name,
              phoneNo: payload.phoneNumber,
              email: payload.email,
              address: payload.address,
              nationalId: payload.nationalId,
              idType: payload.idType,
              idImages: payload.idImages,
            },
            agentId
          );

          const newClient = customerToClient(customer);
          const updatedClients = [newClient, ...get().clients];

          set({
            clients: updatedClients,
            totalClients: updatedClients.length,
            isLoading: false,
          });

          return newClient;
        } catch (error: any) {
          const errorMessage = error.message || 'Failed to create client';
          set({
            error: errorMessage,
            isLoading: false,
          });
          throw new Error(errorMessage);
        }
      },
      clearError: () => set({ error: null }),
    }),
    {
      name: 'emicon-clients',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        clients: state.clients,
        allClients: state.allClients,
        totalClients: state.totalClients,
      }),
    }
  )
);


