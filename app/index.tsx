import { Redirect } from 'expo-router';

import { useSessionStore } from '@/store/sessionStore';

export default function Index() {
  const isHydrated = useSessionStore((state) => state.isHydrated);
  const status = useSessionStore((state) => state.status);
  const mustChangePassword = useSessionStore((state) => state.agent?.mustChangePassword);

  if (!isHydrated) {
    return null;
  }

  if (status === 'authenticated' && mustChangePassword) {
    return <Redirect href="/(main)/account/change-password" />;
  }

  if (status === 'authenticated') {
    return <Redirect href="/(main)/(tabs)/dashboard" />;
  }

  return <Redirect href="/(auth)/login" />;
}


