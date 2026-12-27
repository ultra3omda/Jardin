import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * 24 / 32 on a phone, 30 / 38 beyond. Arabic has its own title font, one size up, and taller
 * lines for the marks above and under its letters.
 * Exported for the few pages whose title is not in a `PageHeader` (sign-in, first steps): there
 * is one style of page title, and this is it.
 */
export const PAGE_TITLE_CLASS =
  'font-display text-2xl font-semibold leading-8 text-foreground sm:text-3xl sm:leading-[2.375rem] rtl:font-display-ar rtl:text-[1.75rem] rtl:leading-10 sm:rtl:text-[2.125rem] sm:rtl:leading-[3rem]';

export interface PageHeaderProps {
  /** Page title — rendered as the single <h1>. */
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
 */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
      {/* A long description goes on two lines before it pushes the actions under the title. */}
      <div className={cn(description && 'min-w-0 flex-1 basis-60')}>
        <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
        {description && (
          <p className="mt-1 text-base leading-6 text-muted-foreground">{description}</p>
        )}
      </div>
      {actions}
    </div>
  );
}
