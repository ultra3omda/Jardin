import type { ReactNode } from 'react';

import { Notice } from '@/components/ui/notice';

interface RefusalProps {
  /** `caution` for what only asks to wait, such as too many tries in a short time. */
  role?: 'negative' | 'caution';
  children: ReactNode;
}

/** Why it did not work, read out at once, and the way out when there is one. */
export function Refusal({ role = 'negative', children }: RefusalProps) {
  return (
    <Notice role={role} announce="alert">
      <div className="space-y-2">{children}</div>
    </Notice>
  );
}
