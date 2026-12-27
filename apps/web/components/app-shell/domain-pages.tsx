import { Link } from '@/i18n/routing';
import type { NavItem, NavSection } from '@/lib/nav/use-menu';
import { bringIntoView } from '@/lib/ui/bring-into-view';
import { cn } from '@/lib/utils';

interface Props {
  /** What the button of the domain says that it opens. */
  id: string;
  section: NavSection;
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

/** The pages of the domain that is open, by subject when it has many. */
export function DomainPages({ id, section, currentHref, onNavigate }: Props) {
  const current = section.items.find(({ href }) => href === currentHref);
  // A page reached by the tabs of another one: the menu shows where those tabs are.
  const shownAs = current?.under ?? current?.id;
  const groups = bySubject(section.items.filter(({ under }) => !under));
  return (
    <nav
      id={id}
      aria-label={section.label}
      // The line that ties the pages to the sign of their domain.
      className="mb-2 ms-[1.4375rem] border-s-2 border-hairline ps-3 duration-reveal ease-enter motion-safe:animate-in motion-safe:fade-in"
    >
      {groups.map(({ subject, pages }) => {
        const entries = pages.map((item) => (
          <Entry key={item.id} item={item} isActive={item.id === shownAs} onNavigate={onNavigate} />
        ));
        return subject ? (
          <div key={subject} role="group" aria-label={subject} className="[&+&]:mt-2">
            <p
              aria-hidden="true"
              className="px-3 pb-0.5 pt-1.5 text-xs leading-4 text-muted-foreground"
            >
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

function Entry({ item: { href, label }, isActive, onNavigate }: EntryProps) {
  return (
    <Link
      ref={isActive ? bringIntoView : undefined}
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center rounded-full px-3 py-1.5 text-sm leading-5 duration-press ease-standard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors lg:min-h-9',
        isActive
          ? 'bg-primary font-semibold text-primary-foreground'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      <span className="min-w-0 break-words">{label}</span>
    </Link>
  );
}
