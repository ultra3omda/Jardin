'use client';

import { DomainList } from './domain-list';
import { MenuHead } from './menu-head';
import { useDomains } from './use-domains';

/** The menu at the side of a large screen: a white leaf laid on the paper, always as wide. */
export function SideMenu({ label }: { label: string }) {
  const domains = useDomains();
  return (
    <aside
      aria-label={label}
      className="sticky top-0 z-40 hidden h-screen w-[17rem] shrink-0 flex-col rounded-e-[2rem] border-e border-hairline bg-card text-foreground lg:flex"
    >
      <MenuHead home={domains.home} />
      <DomainList domains={domains} />
    </aside>
  );
}
