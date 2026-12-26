import { useEffect, useState } from 'react';

import { wasWelcomeSeen } from '@/lib/auth/secure-storage';

/**
 * Whether the first steps were already shown on this phone; `undefined` while the phone is
 * asked. A phone that cannot answer is not shown them again and again.
 */
export function useWelcomeSeen(): boolean | undefined {
  const [isSeen, setSeen] = useState<boolean>();

  useEffect(() => {
    let isAsking = true;
    wasWelcomeSeen()
      .catch(() => true)
      .then((answer) => {
        if (isAsking) setSeen(answer);
      });
    return () => {
      isAsking = false;
    };
  }, []);

  return isSeen;
}
