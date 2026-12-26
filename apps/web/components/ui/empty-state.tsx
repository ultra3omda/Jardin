import React from 'react';

import { Button } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import type { IllustrationName } from '@/components/ui/illustration-names';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

/**
 * On a screen where people work, a picture goes with the sentence and the button: it does not
 * stand for them (design-system/klasso/MASTER.md § 9).
 */
const PICTURE_WIDTH = 120;

type ActionWithHref = { label: string; href: string };
type ActionWithClick = { label: string; onClick: () => void };
type Action = ActionWithHref | ActionWithClick;

function isHrefAction(action: Action): action is ActionWithHref {
  return 'href' in action;
}

interface EmptyStateProps {
  /** One of the pictures of Klasso, in place of `icon`. */
  illustration?: IllustrationName;
  /** The width of the picture, in pixels. */
  size?: number;
  /** Icon element rendered at the top (e.g. a Lucide icon), where no picture fits. */
  icon?: React.ReactNode;
  /** Main title — short, descriptive */
  title: string;
  /** One sentence: what will be here, or what to do. */
  description?: string;
  /** The button that fills the state (link or click handler). */
  action?: Action;
  className?: string;
}

/**
 * Reusable empty state component for tables, lists, and pages with no data: a title, a sentence
 * and, whenever possible, the button that fills it.
 *
 * @example
 * <EmptyState
 *   illustration="aucun-eleve"
 *   title="Aucun élève"
 *   description="Ajoutez votre premier élève pour commencer."
 *   action={{ label: 'Ajouter un élève', href: '/students/new' }}
 * />
 */
export function EmptyState({
  illustration,
  size = PICTURE_WIDTH,
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-4 py-6 text-center',
        className,
      )}
      role="status"
      aria-label={title}
    >
      {illustration ? (
        <Illustration name={illustration} size={size} />
      ) : (
        icon && (
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full bg-sunken text-muted-foreground"
            aria-hidden="true"
          >
            {icon}
          </div>
        )
      )}

      <p className="text-base font-semibold text-foreground">{title}</p>

      {description && <p className="max-w-[22rem] text-sm text-muted-foreground">{description}</p>}

      {action &&
        (isHrefAction(action) ? (
          <Button asChild variant="default">
            <Link href={action.href}>{action.label}</Link>
          </Button>
        ) : (
          <Button variant="default" onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
    </div>
  );
}
