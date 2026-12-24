/** G2 — Affecter un frais `/frais/affectation/new`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { BulkAssignClient } from '../bulk-assign-client';

export default function AssignFeePage() {
  return <BulkAssignClient />;
}
