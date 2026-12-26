import React from 'react';

import { Button } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { Link } from '@/i18n/routing';
import type { SpotName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

type ActionWithHref = { label: string; href: string };
type ActionWithClick = { label: string; onClick: () => void };
type Action = ActionWithHref | ActionWithClick;

function isHrefAction(action: Action): action is ActionWithHref {
  return 'href' in action;
}

/** Width of the picture of an empty page, in pixels. */
const PICTURE_WIDTH = 160;

/** What stands above the title: a small icon, or one of the pictures of Klasso. */
type Emblem =
  | { /** Icon element rendered at the top (e.g. a Lucide icon) */ icon: React.ReactNode; illustration?: undefined }
  | { /** The picture drawn for this page. It takes the place of the icon. */ illustration: SpotName; icon?: undefined };

interface EmptyStateTexts {
  /** Main title — short, descriptive */
  title: string;
  /** Optional secondary text */
  description?: string;
  /** Optional CTA button (link or click handler) */
  action?: Action;
  className?: string;
}

export type EmptyStateProps = EmptyStateTexts & Emblem;

/**
 * Reusable empty state component for tables, lists, and pages with no data.
 *
 * @example
 * <EmptyState
 *   icon={<Users className="h-8 w-8" />}
 *   title="Aucun élève"
 *   description="Ajoutez votre premier élève pour commencer."
 *   action={{ label: 'Ajouter un élève', href: '/students/new' }}
 * />
 */
export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-6 text-center',
        className,
      )}
      role="status"
      aria-label={title}
    >
      {illustration ? (
        <Illustration name={illustration} width={PICTURE_WIDTH} className="mb-4" />
      ) : (
        <div
          className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-paper-100 text-navy-500"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      <p className="mb-1 text-base font-semibold text-navy-900">{title}</p>

      {description && (
        <p className="mb-6 max-w-xs text-sm text-ink-500">{description}</p>
      )}

      {action && (
        <div className="mt-2">
          {isHrefAction(action) ? (
            <Button asChild variant="default" size="sm">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ) : (
            <Button variant="default" size="sm" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
