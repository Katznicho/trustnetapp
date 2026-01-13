import { useNetworkStore } from '@/store/networkStore';

/**
 * Check if error is a network error and update network store
 */
export async function handleNetworkError(error: any): Promise<never> {
  if (error.message === 'NO_INTERNET' || error.message.includes('Network error')) {
    // Trigger network check to update the store
    await useNetworkStore.getState().checkConnection();
    throw new Error('NO_INTERNET');
  }
  throw error;
}

