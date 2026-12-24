import { ArrowLeft } from 'lucide-react';

import { Link } from '@/i18n/routing';

/** The way back to a list, above the page of one of its things. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
    >
      <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
      {label}
    </Link>
  );
}
