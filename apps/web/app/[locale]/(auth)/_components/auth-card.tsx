'use client';

import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';

import { Illustration } from '@/components/ui/illustration';
import { PAGE_TITLE_CLASS } from '@/components/ui/page-header';
import type { SpotName } from '@/lib/illustrations/catalogue';
import { usePageTitle } from '@/lib/ui/use-page-title';
import { cn } from '@/lib/utils';

/** Width of the picture, in pixels. */
const PICTURE_WIDTH = 140;

interface AuthCardProps {
  /** Also names the tab of the browser. */
  title: string;
  /** Before the title, when all went well. */
  icon?: LucideIcon;
  /** Above the title: the picture of what happened. */
  illustration?: SpotName;
  /**
   * The step takes the place of a form or of a wait: its title takes the focus, which the
   * button that was pressed has lost, so that a screen reader says what happened.
   */
  isResult?: boolean;
  description?: string;
  children: ReactNode;
}

/**
 * A step around the sign-in: what it is for, then what there is to do. One column laid on the
 * paper, as the sign-in itself: the fields are the only white of the page.
 */
export function AuthCard({
  title,
  icon: Icon,
  illustration,
  isResult = false,
  description,
  children,
}: AuthCardProps) {
  const t = useTranslations('common');
  const heading = useRef<HTMLHeadingElement>(null);
  usePageTitle(`${title} — ${t('appName')}`);

  useEffect(() => {
    if (isResult) heading.current?.focus();
  }, [isResult]);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        {illustration && (
          <Illustration name={illustration} width={PICTURE_WIDTH} isEager className="mx-auto mb-4" />
        )}
        <h1
          ref={heading}
          tabIndex={isResult ? -1 : undefined}
          className={cn(PAGE_TITLE_CLASS, 'flex items-center gap-2 focus:outline-none')}
        >
          {Icon && <Icon className="h-6 w-6 shrink-0 text-positive" aria-hidden="true" />}
          <span className="min-w-0 break-words">{title}</span>
        </h1>
        {description && <p className="text-base leading-6 text-muted-foreground">{description}</p>}
      </header>
      <div className="space-y-5">{children}</div>
    </div>
  );
}
