import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';

interface Props {
  title: string;
  /** Whose page it is, up to the link. */
  text: string;
  link: { href: string; label: string };
}

/** A page made for others, with the way to one's own. */
export function Elsewhere({ title, text, link }: Props) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} />
      <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        {text}{' '}
        <Link href={link.href} className="font-medium underline">
          {link.label}
        </Link>
        .
      </p>
    </div>
  );
}
