import { notFound } from 'next/navigation';

/** Robots make up addresses without end: do not keep a page for each of them. */
export const dynamic = 'force-dynamic';

/**
 * Every address that has no page. Without it, Next answers with a page of its
 * own, in English, instead of `../not-found.tsx` in the language of the address.
 */
export default function UnknownAddress(): never {
  notFound();
}
