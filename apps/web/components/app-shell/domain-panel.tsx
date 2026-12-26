import { Link } from '@/i18n/routing';
import type { NavSection } from '@/lib/nav/use-menu';
import { cn } from '@/lib/utils';

import { FOCUS_ON_NIGHT, HOVER_ON_NIGHT } from './on-night';

interface Props {
  /** What the button of the domain says that it opens. */
  id?: string;
  section: NavSection | undefined;
  /** Address of the entry the page belongs to. */
  currentHref: string | undefined;
  onNavigate?: () => void;
}

/** Second level of the menu: the pages of one domain. */
export function DomainPanel({ id, section, currentHref, onNavigate }: Props) {
  if (!section) return null;
  return (
    <nav id={id} aria-label={section.label} className="min-w-0 flex-1 overflow-y-auto px-2 py-3">
      <p className="px-3 pb-2 pt-1 text-sm font-semibold leading-5 text-on-night-muted">
        {section.label}
      </p>
      {section.items.map((item) => {
        const active = item.href === currentHref;
        const Icon = item.icon;
        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm leading-5 text-on-night',
              FOCUS_ON_NIGHT,
              active ? 'bg-night-active font-semibold' : HOVER_ON_NIGHT,
            )}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
