import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

import { useIsPagePart } from './page-part';
import { usePageSign } from './page-sign';

/**
 * 24 / 32 on a phone, 30 / 38 beyond. Arabic has its own title font, one size up, and taller
 * lines for the marks above and under its letters.
 * Exported for the few pages whose title is not in a `PageHeader` (sign-in, first steps): there
 * is one style of page title, and this is it.
 */
export const PAGE_TITLE_CLASS =
  'font-display text-2xl font-semibold leading-8 text-foreground sm:text-3xl sm:leading-[2.375rem] rtl:font-display-ar rtl:text-[1.75rem] rtl:leading-10 sm:rtl:text-[2.125rem] sm:rtl:leading-[3rem]';

/** The title of a part, under the one of its page: ink, in the font of the text. */
const PART_TITLE_CLASS = 'text-xl font-semibold leading-7 text-foreground';

export interface PageHeaderProps {
  /** Page title — rendered as the single <h1>, or as an <h2> in a part of a page. */
  title: string;
  /** One sentence of help under the title. */
  description?: ReactNode;
  /** Actions at the end of the line (main button, filters…). */
  actions?: ReactNode;
  className?: string;
}

/**
 * The one head of a page (design-system/klasso/MASTER.md § 7.3): its title in Fraunces, the only
 * place where that font writes, one sentence of help, and the actions at the end. On a phone the
 * actions go under the title when there is no room beside it.
 *
 * In the back-office, the sign of its domain stands before the title, as on the menu.
 *
 * What a tab shows brings a head too: the page has its title already, so this one steps down.
 */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  const isPart = useIsPagePart();
  const sign = usePageSign();
  const Title = isPart ? 'h2' : 'h1';
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
      {/* A long description goes on two lines before it pushes the actions under the title. */}
      <div className={cn(description && 'min-w-0 flex-1 basis-60')}>
        <div className="flex items-center gap-3">
          {!isPart && sign}
          <Title className={isPart ? PART_TITLE_CLASS : PAGE_TITLE_CLASS}>{title}</Title>
        </div>
        {description && (
          <p
            className={cn(
              'mt-1 text-muted-foreground',
              isPart ? 'text-sm leading-5' : 'text-base leading-6',
            )}
          >
            {description}
          </p>
        )}
      </div>
      {actions}
    </div>
  );
}
