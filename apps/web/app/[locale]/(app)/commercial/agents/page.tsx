import { PageHeader } from '@/components/ui/page-header';
import { AgentsClient } from './agents-client';

export const dynamic = 'force-dynamic';

export default function CommercialAgentsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <PageHeader
        title="Commerciaux"
        description="Un commercial inscrit des écoles, invite leur directeur et enregistre leurs contrats. Il ne voit aucune donnée des écoles."
      />
      <AgentsClient />
    </div>
  );
}
