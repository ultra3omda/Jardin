import type { ReactNode } from 'react';

import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';

interface Props {
  title: string;
  /** Whose page it is, with the way to one's own: `t.rich('…', { link: wayTo('/hr') })`. */
  text: ReactNode;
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
export function Elsewhere({ title, text }: Props) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} />
      {/* It was there with the page: nothing to read out. */}
      <Notice announce={false}>{text}</Notice>
    </div>
  );
}
