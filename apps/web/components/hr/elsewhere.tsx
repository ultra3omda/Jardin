import type { ReactNode } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';

interface Props {
  title: string;
  /** Whose page it is, with the way to one's own: `t.rich('…', { link: wayTo('/hr') })`. */
  text: ReactNode;
  /** The way, when `text` stops just before it. */
  link?: { href: string; label: string };
}

/** For the `<link>` of a sentence. */
export const wayTo = (href: string) =>
  function Way(label: ReactNode) {
    return (
      <Link href={href} className="font-medium underline">
        {label}
      </Link>
    );
  };

/** A page made for others, with the way to one's own. */
export function Elsewhere({ title, text, link }: Props) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} />
      <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        {text}
        {link && <> {wayTo(link.href)(link.label)}.</>}
      </p>
    </div>
  );
}
