import { SubscriptionClient } from './subscription-client';

export const dynamic = 'force-dynamic';

interface Props {
  /** `?order=…` when the bank sends back here. */
  searchParams: { order?: string | string[] };
}

export default function SubscriptionPage({ searchParams: { order } }: Props) {
  return <SubscriptionClient order={typeof order === 'string' ? order : undefined} />;
}
