'use client';

import { useId, useRef } from 'react';

import { useCloseOutside } from '@/lib/ui/use-close-outside';
import { cn } from '@/lib/utils';

import { DomainPanel } from './domain-panel';
import { DomainRail } from './domain-rail';
import { MenuHead } from './menu-head';
import { MenuSkeleton } from './menu-skeleton';
import { useDomains } from './use-domains';

/**
 * The menu at the side of a large screen. The pages of a domain stand beside the domains only
 * when there is a choice to make: a page alone in its domain, such as the first one, leaves
 * their room to the content. From there, the pages of another domain open over the content,
 * which does not move.
 */
export function SideMenu({ label }: { label: string }) {
  const { sections, page, chosen, domain, home, lookAt, stopLooking } = useDomains();
  const panelId = useId();
  const menuRef = useRef<HTMLElement>(null);
  const isDocked = page !== undefined && page.section.items.length > 1;
  // Only once somebody asked for it: nobody finds a menu lying over the page they just opened.
  const isOver = !isDocked && chosen !== undefined;
  useCloseOutside(menuRef, isOver, stopLooking);

  function closeFromKeyboard() {
    // The panel goes away with the focus it holds: back to the domain that opened it.
    menuRef.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
    stopLooking();
  }

  return (
    <aside
      ref={menuRef}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOver) closeFromKeyboard();
      }}
      className={cn(
        'sticky top-0 z-40 hidden h-screen shrink-0 flex-col bg-night text-on-night lg:flex',
        isDocked ? 'w-72' : 'w-[6.75rem]',
      )}
    >
      <MenuHead home={home} isNarrow={!isDocked} />
      {sections.length === 0 ? (
        <MenuSkeleton />
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <DomainRail
            sections={sections}
            activeId={domain?.id ?? ''}
            onSelect={lookAt}
            panelId={panelId}
          />
          {isDocked && <DomainPanel id={panelId} section={domain} currentHref={page.item.href} />}
        </div>
      )}
      {isOver && (
        <div className="absolute inset-y-0 start-full flex w-56 border-s border-night-active bg-night pt-3 shadow-floating duration-reveal ease-enter motion-safe:animate-in motion-safe:fade-in">
          <DomainPanel
            id={panelId}
            section={chosen}
            currentHref={page?.item.href}
            onNavigate={stopLooking}
          />
        </div>
      )}
    </aside>
  );
}
