import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { Deposit, Payment } from '@/types';

type NewPayment = {
  clientId: string;
  clientName: string;
  amount: number;
  reference?: string;
};

type NewDeposit = {
  clientId: string;
  customerName?: string;
  clientName?: string;
  amount: number;
  reference?: string;
  referenceNumber?: string;
};

type PaymentsState = {
  payments: Payment[];
  deposits: Deposit[];
  addPayment: (payload: NewPayment) => Payment;
  addDeposit: (payload: NewDeposit) => Deposit;
  totalCollected: number;
  totalDeposits: number;
};

export const usePaymentsStore = create<PaymentsState>()(
  persist(
    (set, get) => ({
      payments: [],
      deposits: [],
      totalCollected: 0,
      totalDeposits: 0,
      addPayment: ({ clientId, clientName, amount, reference }) => {
        const payment: Payment = {
          id: `payment-${Date.now()}`,
          clientId,
          clientName,
          amount,
          reference,
          paidAt: new Date().toISOString(),
        };

        const updatedPayments = [payment, ...get().payments];
        const totalCollected = updatedPayments.reduce((sum, item) => sum + item.amount, 0);

        set({
          payments: updatedPayments,
          totalCollected,
        });

        return payment;
      },
      addDeposit: ({ clientId, customerName, clientName, amount, reference, referenceNumber }) => {
        const deposit: Deposit = {
          id: `deposit-${Date.now()}`,
          clientId,
          customerName: customerName || clientName,
          clientName: clientName || customerName,
          amount,
          reference,
          referenceNumber,
          depositedAt: new Date().toISOString(),
        };

        const updatedDeposits = [deposit, ...get().deposits];
        const totalDeposits = updatedDeposits.reduce((sum, item) => sum + item.amount, 0);

        set({
          deposits: updatedDeposits,
          totalDeposits,
        });

        return deposit;
      },
    }),
    {
      name: 'emicon-payments',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);


