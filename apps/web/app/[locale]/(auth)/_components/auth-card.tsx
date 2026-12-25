'use client';

import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePageTitle } from '@/lib/ui/use-page-title';

interface AuthCardProps {
  /** Also names the tab of the browser. */
  title: string;
  /** Before the title, when all went well. */
  icon?: LucideIcon;
  /**
   * The card takes the place of a form or of a wait: its title takes the focus, which the
   * button that was pressed has lost, so that a screen reader says what happened.
   */
  isResult?: boolean;
  description?: string;
  children: ReactNode;
}

/** A step around the sign-in: what it is for, then what there is to do. */
export function AuthCard({
  title,
  icon: Icon,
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
    <Card>
      <CardHeader>
        <CardTitle
          as="h1"
          ref={heading}
          tabIndex={isResult ? -1 : undefined}
          className="flex items-center gap-2 leading-tight focus:outline-none"
        >
          {Icon && <Icon className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />}
          <span className="min-w-0 break-words">{title}</span>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}
