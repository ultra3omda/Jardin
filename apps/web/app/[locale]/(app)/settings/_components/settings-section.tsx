import { useId, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** The one width of the pages of settings: a column that starts where the page starts. */
export const SETTINGS_COLUMN = 'max-w-[44rem]';

interface SettingsSectionProps {
  title: string;
  /** One sentence that says what the setting is for. */
  intro?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * A section of a page of settings: laid on the paper under a hairline, with its title, what it
 * is for, its fields and its own button.
 */
export function SettingsSection({ title, intro, className, children }: SettingsSectionProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn('space-y-5 border-t border-hairline pt-8', className)}
    >
      <div className="space-y-1">
        <h2 id={id} className="text-lg font-semibold leading-[1.625rem] text-foreground">
          {title}
        </h2>
        {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </section>
  );
}
