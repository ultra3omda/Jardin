import { PageHeader } from '@/components/ui/page-header';

import { ImportsClient } from './imports-client';

export const dynamic = 'force-dynamic';

export default function ImportsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Importer des données"
        description="Vous voyez ce que devient chaque ligne avant que rien ne soit enregistré."
      />
      <ImportsClient />
    </div>
  );
}
