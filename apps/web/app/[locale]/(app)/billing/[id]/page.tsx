import { InvoiceClient } from './invoice-client';

export const dynamic = 'force-dynamic';

export default function InvoicePage({ params }: { params: { id: string } }) {
  return <InvoiceClient id={params.id} />;
}
