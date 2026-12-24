import { Link } from '@/i18n/routing';
import type { NavSection } from '@/lib/nav/use-menu';

interface Props {
  section: NavSection | undefined;
  /** Address of the entry the page belongs to. */
  currentHref: string | undefined;
  onNavigate?: () => void;
}

/** Second level of the menu: the pages of one domain. */
export function DomainPanel({ section, currentHref, onNavigate }: Props) {
  if (!section) return null;
  return (
    <nav aria-label={section.label} className="min-w-0 flex-1 overflow-y-auto px-2 py-3">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wide text-navy-500">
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
            className={`flex items-start gap-2.5 rounded-md px-3 py-2 text-sm leading-snug ${
              active ? 'bg-navy-800 text-white' : 'text-[#c8cdd6] hover:bg-white/5 hover:text-white'
            }`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
