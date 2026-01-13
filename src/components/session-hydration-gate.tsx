import { ReactNode, useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';

import { useSessionStore } from '@/store/sessionStore';

type SessionHydrationGateProps = {
  children: ReactNode;
};

export function SessionHydrationGate({ children }: SessionHydrationGateProps) {
  const isHydrated = useSessionStore((store) => store.isHydrated);
  const [forceShow, setForceShow] = useState(false);

  // Force show after 3 seconds if hydration hasn't completed
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!isHydrated) {
        console.warn('Session hydration taking too long, forcing splash screen to hide');
        setForceShow(true);
        SplashScreen.hideAsync().catch(() => {
          // noop - splash screen already hidden or fails silently
        });
      }
    }, 3000);

    return () => clearTimeout(timeout);
  }, [isHydrated]);

  useEffect(() => {
    if (isHydrated || forceShow) {
      SplashScreen.hideAsync().catch(() => {
        // noop - splash screen already hidden or fails silently
      });
    }
  }, [isHydrated, forceShow]);

  if (!isHydrated && !forceShow) {
    return null;
  }

  return <>{children}</>;
}


