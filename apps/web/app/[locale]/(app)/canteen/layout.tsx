import type { ReactNode } from 'react';

import { CanteenPages } from '@/components/canteen/canteen-pages';

/** The pages of the canteen are one subject: one title, one row of tabs. */
export default function CanteenLayout({ children }: { children: ReactNode }) {
  return <CanteenPages>{children}</CanteenPages>;
}
