'use client';

import { useId, useState, type ReactNode } from 'react';

import { BackLink } from '@/components/ui/back-link';
import { PAGE_TITLE_CLASS } from '@/components/ui/page-header';
import { Tabs, type TabDef } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface Props {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: ReactNode;
  /** Initials, on the pale tint of the action colour. */
  avatar?: { initials: string; className?: string };
  /** In place of `avatar`: the photo of a pupil, a logo. */
  portrait?: ReactNode;
  /** Beside the name, what it is today: a `StatusChip`. */
  status?: ReactNode;
  actions?: ReactNode;
  /** With `panels`: what is known of it, by tabs. */
  tabs?: TabDef[];
  panels?: Record<string, ReactNode>;
  defaultTab?: string;
  /** Without tabs: the sections of the page (`DetailSection`), laid on the paper. */
  children?: ReactNode;
}

/**
 * The page of one person or thing (design-system/klasso/pages/eleves-classes.md): the way back,
 * its picture, its name as the title of the page, what it is today and what can be done with it;
 * then what is known of it, by tabs or as sections on the paper.
 */
export function DetailPage({
  backHref,
  backLabel,
  title,
  subtitle,
  avatar,
  portrait,
  status,
  actions,
  tabs,
  panels,
  defaultTab,
  children,
}: Props) {
  const [active, setActive] = useState(defaultTab ?? tabs?.[0]?.id ?? '');
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <BackLink href={backHref} label={backLabel} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {portrait ?? (avatar && <Initials {...avatar} />)}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className={cn(PAGE_TITLE_CLASS, 'break-words')}>{title}</h1>
                {status}
              </div>
              {subtitle ? (
                <p className="mt-1 text-base leading-6 text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </header>

      {tabs && panels ? (
        <Tabs label={title} tabs={tabs} active={active} onChange={setActive}>
          {panels[active]}
        </Tabs>
      ) : (
        <div className="space-y-8">{children}</div>
      )}
    </div>
  );
}

function Initials({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-lg font-semibold',
        className ?? 'bg-primary/10 text-primary',
      )}
    >
      {initials}
    </span>
  );
}

interface SectionProps {
  title: ReactNode;
  /** At the end of the line of the title: the button that adds to the section. */
  action?: ReactNode;
  children: ReactNode;
}

/** One subject of a `DetailPage`: a title and what it holds, on the paper and not in a card. */
export function DetailSection({ title, action, children }: SectionProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-hairline pb-2">
        <h2 id={id} className="text-lg font-semibold leading-[1.625rem] text-foreground">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
