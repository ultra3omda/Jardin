import { AgentsClient } from './agents-client';

export const dynamic = 'force-dynamic';

export default function CommercialAgentsPage() {
  return (
    <div className="mx-auto max-w-3xl py-2">
      <AgentsClient />
    </div>
  );
}
