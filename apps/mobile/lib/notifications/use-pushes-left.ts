import { useEffect } from 'react';
import { AppState } from 'react-native';

import { reportError } from '@/lib/log';
import { giveUpPushesLeft } from './push';

/**
 * For the sign-in page: nobody is signed in on this phone. What the last logout could not stop,
 * for want of a network, is tried again now and each time the app comes back.
 */
export function usePushesLeft(): void {
  useEffect(() => {
    const giveUp = () => {
      giveUpPushesLeft().catch((error: unknown) => reportError('pushes', error));
    };
    giveUp();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') giveUp();
    });
    return () => subscription.remove();
  }, []);
}
