import { ClosureClient } from './closure-client';

export const dynamic = 'force-dynamic';

export default function ClosurePage({ params }: { params: { id: string } }) {
  return <ClosureClient id={params.id} />;
}
