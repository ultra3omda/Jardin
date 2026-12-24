import { InvoiceClient } from './invoice-client';

export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
  searchParams?: { receive?: string };
}

export default function InvoicePage({ params, searchParams }: Props) {
  return <InvoiceClient id={params.id} isReceiving={searchParams?.receive === '1'} />;
}
