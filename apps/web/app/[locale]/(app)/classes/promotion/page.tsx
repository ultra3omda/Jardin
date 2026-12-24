/** G7 — Passage de classe `/classes/promotion`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { ClassPromotionClient } from './class-promotion-client';

export default function ClassPromotionPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Passage de classe</h1>
        <p className="text-sm text-muted-foreground">
          Choisissez pour chaque classe celle de l&apos;année suivante, vérifiez, puis confirmez. Un
          passage peut être annulé.
        </p>
      </header>

      <ClassPromotionClient />
    </div>
  );
}
