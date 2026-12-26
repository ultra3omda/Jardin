import { useContext, useMemo, type ReactNode } from 'react';

import { useAuthStore } from '@/lib/auth/store';
import { PhoneEdges } from '@/lib/phone-edges';
import { hasTabFor } from '@/lib/tabs';

/**
 * A screen of the tabs keeps clear of the top edge of the phone by itself. Opened by somebody who
 * has no tab for it, it stands below the bar that leads back, which has already done so: the
 * screen is told that nothing is above it.
 */
export function BelowTheBar({ section, children }: { section: string; children: ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  const edges = useContext(PhoneEdges);
  const below = useMemo(() => (edges ? { ...edges, top: 0 } : null), [edges]);
  if (!role || !below || hasTabFor(role, section)) return <>{children}</>;
  return <PhoneEdges.Provider value={below}>{children}</PhoneEdges.Provider>;
}
