import { Redirect } from 'expo-router';

import { useSessionStore } from '@/store/sessionStore';

export default function Index() {
  const isHydrated = useSessionStore((state) => state.isHydrated);
  const status = useSessionStore((state) => state.status);

  if (!isHydrated) {
    return null;
  }

  if (status === 'authenticated') {
    return <Redirect href="/(main)/(tabs)/dashboard" />;
  }

  return <Redirect href="/(auth)/login" />;
}


