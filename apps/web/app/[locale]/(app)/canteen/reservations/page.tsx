/** G4 — Réservations cantine `/canteen/reservations`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { ReservationsClient } from './reservations-client';

export default function CanteenReservationsPage() {
  return <ReservationsClient />;
}
