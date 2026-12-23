import { DirectionOnly } from '@/components/students/direction-only';

import { BulkImportForm } from './bulk-import-form';

/**
 * V2 — Module Élèves : page `/students/bulk-import` (fichier Excel ou CSV).
 * Server component minimal — l'UI est dans le client `<BulkImportForm>`.
 */
export const dynamic = 'force-dynamic';

export default function BulkImportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Importer des élèves</h1>
        <p className="text-sm text-muted-foreground">
          Vous voyez ce que devient chaque ligne avant que rien ne soit enregistré.
        </p>
      </header>
      <DirectionOnly refusal="l’import des élèves est réservé à la direction de l’établissement.">
        <BulkImportForm />
      </DirectionOnly>
    </div>
  );
}
