import type { ReactNode } from 'react';

import { Card } from '@klasso/ui-mobile';

/** One entry of a list, such as an incident or a visit. */
export function EntryCard({ children }: { children: ReactNode }) {
  return <Card style={{ marginBottom: 12 }}>{children}</Card>;
}
