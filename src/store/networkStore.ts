import { create } from 'zustand';
import * as Network from 'expo-network';

type NetworkState = {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  checkConnection: () => Promise<void>;
};

export const useNetworkStore = create<NetworkState>((set) => ({
  isConnected: null,
  isInternetReachable: null,
  checkConnection: async () => {
    try {
      const networkState = await Network.getNetworkStateAsync();
      set({
        isConnected: networkState.isConnected,
        isInternetReachable: networkState.isInternetReachable,
      });
    } catch (error) {
      set({
        isConnected: false,
        isInternetReachable: false,
      });
    }
  },
}));

