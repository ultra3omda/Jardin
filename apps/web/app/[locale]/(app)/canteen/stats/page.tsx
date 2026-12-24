/** G4 — Statistiques cantine `/canteen/stats`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { StatsClient } from './stats-client';

export default function CanteenStatsPage() {
  return <StatsClient />;
}
