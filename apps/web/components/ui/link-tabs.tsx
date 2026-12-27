import { Link } from '@/i18n/routing';

import { TAB_LIST_CLASS, tabClass } from './tabs';

export interface LinkTab {
  href: string;
  label: string;
}

interface Props {
  /** What the pages are about, for screen readers. */
  label: string;
  tabs: LinkTab[];
  /** The address of the page that is open. */
  current: string;
}

/** The pages of one subject, with the look of `Tabs`: each has an address, so each is a link. */
export function LinkTabs({ label, tabs, current }: Props) {
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={label} className={TAB_LIST_CLASS}>
      {tabs.map(({ href, label: name }) => (
        <Link
          key={href}
          href={href as never}
          aria-current={href === current ? 'page' : undefined}
          className={tabClass(href === current)}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
