/** G2 — Impayés `/frais/impayes`. Server Component shell. */
export const dynamic = 'force-dynamic';

import { UnpaidClient } from './unpaid-client';

interface Props {
  /**
   * `?student=…` opens on what one pupil owes, `&when=upcoming` on what is still to come: the form
   * of an invoice leads there.
   */
  searchParams?: { student?: string | string[]; when?: string | string[] };
}

export default function UnpaidPage({ searchParams: { student, when } = {} }: Props) {
  const studentId = typeof student === 'string' ? student : '';
  // By the key, another address is another list: the menu leads back to everybody.
  return (
    <UnpaidClient
      key={`${studentId} ${when}`}
      studentId={studentId}
      when={when === 'upcoming' ? 'upcoming' : 'late'}
    />
  );
}
