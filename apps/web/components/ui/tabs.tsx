'use client';

import { useId, type KeyboardEvent, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface TabDef {
  id: string;
  label: string;
}

interface Props {
  /** What the tabs are about, for screen readers. */
  label: string;
  tabs: TabDef[];
  active: string;
  onChange: (id: string) => void;
  /** What the active tab shows. */
  children: ReactNode;
}

/**
 * Tabs, with what the active one shows. The Tab key stops once on them, on the active one;
 * the arrows go from one to the next. A single tab is no choice: only its content is shown.
 *
 * A sunken track, and the active tab laid on it like a card: it is told by its shape as well as
 * by its colour.
 */
export function Tabs({ label, tabs, active, onChange, children }: Props) {
  const id = useId();
  if (tabs.length < 2) return <>{children}</>;

  const tabId = (tab: string) => `${id}-${tab}`;
  const panelId = `${id}-panel`;

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const index = tabs.findIndex((tab) => tab.id === active);
    const isRightToLeft = event.currentTarget.closest('[dir]')?.getAttribute('dir') === 'rtl';
    const right = isRightToLeft ? -1 : 1;
    const targets: Record<string, number> = {
      ArrowRight: index + right,
      ArrowLeft: index - right,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    const next = tabs[(targets[event.key] + tabs.length) % tabs.length].id;
    onChange(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg bg-sunken p-1"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === active;
          return (
            <button
              key={tab.id}
              id={tabId(tab.id)}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={isActive ? panelId : undefined}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={cn(
                'min-h-11 rounded-md px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                isActive
                  ? 'bg-card text-foreground shadow-raised'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(active)}>
        {children}
      </div>
    </>
  );
}
