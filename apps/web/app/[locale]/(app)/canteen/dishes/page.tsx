/** G4 — Catalogue de plats `/canteen/dishes`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { DishesClient } from './dishes-client';

export default function CanteenDishesPage() {
  return <DishesClient />;
}
