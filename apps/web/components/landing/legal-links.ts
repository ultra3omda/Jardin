import type { Route } from 'next';

/** The legal pages; `key` is the text of the link in `landing.footer.legalLinks`. */
export const LEGAL_LINKS = [
  { key: 'privacy', href: '/legal/privacy' as Route },
  { key: 'terms', href: '/legal/terms' as Route },
  { key: 'legalNotice', href: '/legal/legal-notice' as Route },
  { key: 'cookies', href: '/legal/cookies' as Route },
] as const;
