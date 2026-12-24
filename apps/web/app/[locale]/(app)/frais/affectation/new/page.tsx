/** G2 — Affecter un frais `/frais/affectation/new`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { AssignFeeClient } from '../bulk-assign-client';

export default function AssignFeePage() {
  return <AssignFeeClient />;
}
