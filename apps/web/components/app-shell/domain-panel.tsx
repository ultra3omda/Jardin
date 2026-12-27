import { Link } from '@/i18n/routing';
import type { NavItem, NavSection } from '@/lib/nav/use-menu';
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

/** Pages that follow each other under the same subject; those without one stand together. */
function bySubject(items: NavItem[]): { subject?: string; pages: NavItem[] }[] {
  return items.reduce<{ subject?: string; pages: NavItem[] }[]>((groups, item) => {
    const last = groups.at(-1);
    if (last && last.subject === item.group) {
      return [...groups.slice(0, -1), { ...last, pages: [...last.pages, item] }];
    }
    return [...groups, { subject: item.group, pages: [item] }];
  }, []);
}

/** Second level of the menu: the pages of one domain, by subject when it has many. */
export function DomainPanel({ id, section, currentHref, onNavigate }: Props) {
  if (!section) return null;
  const current = section.items.find(({ href }) => href === currentHref);
  // A page reached by the tabs of another one: the menu shows where those tabs are.
  const shownAs = current?.under ?? current?.id;
  const groups = bySubject(section.items.filter(({ under }) => !under));
  return (
    <nav id={id} aria-label={section.label} className="min-w-0 flex-1 overflow-y-auto px-2 py-3">
      <p className="px-3 pb-2 pt-1 text-sm font-semibold leading-5 text-on-night-muted">
        {section.label}
      </p>
      {groups.map(({ subject, pages }) => {
        const entries = pages.map((item) => (
          <Entry key={item.id} item={item} isActive={item.id === shownAs} onNavigate={onNavigate} />
        ));
        return subject ? (
          <div
            key={subject}
            role="group"
            aria-label={subject}
            className="mt-2 border-t border-night-active pt-2"
          >
            <p aria-hidden="true" className="px-3 pb-1 pt-1 text-xs leading-4 text-on-night-muted">
              {subject}
            </p>
            {entries}
          </div>
        ) : (
          <div key="pages">{entries}</div>
        );
      })}
    </nav>
  );
}

interface EntryProps {
  item: NavItem;
  isActive: boolean;
  onNavigate?: () => void;
}

function Entry({ item: { href, icon: Icon, label }, isActive, onNavigate }: EntryProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm leading-5 text-on-night',
        FOCUS_ON_NIGHT,
        isActive ? 'bg-night-active font-semibold' : HOVER_ON_NIGHT,
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{label}</span>
    </Link>
  );
}
