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
  | {
      /** Icon element rendered at the top (e.g. a Lucide icon) */ icon: React.ReactNode;
      illustration?: undefined;
    }
  | {
      /** The picture drawn for this page. It takes the place of the icon. */
      illustration: SpotName;
      icon?: undefined;
    };

interface EmptyStateTexts {
  /** Main title — short, descriptive */
  title: string;
  /** One sentence: what will be here, or what to do. */
  description?: string;
  /** The button that fills the state (link or click handler). */
  action?: Action;
  /** Another way to fill it, quieter: « Importer un fichier » beside « Nouvel élève ». */
  secondaryAction?: Action;
  className?: string;
}

export type EmptyStateProps = EmptyStateTexts & Emblem;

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
  icon,
  illustration,
  title,
  description,
  action,
  secondaryAction,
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
        <Illustration name={illustration} width={PICTURE_WIDTH} />
      ) : (
        <div
          className="flex h-16 w-16 items-center justify-center rounded-full bg-sunken text-muted-foreground"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      <p className="text-base font-semibold text-foreground">{title}</p>

      {description && <p className="max-w-[22rem] text-sm text-muted-foreground">{description}</p>}

      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {action && <ActionButton action={action} variant="default" />}
          {secondaryAction && <ActionButton action={secondaryAction} variant="outline" />}
        </div>
      )}
    </div>
  );
}

function ActionButton({ action, variant }: { action: Action; variant: 'default' | 'outline' }) {
  return isHrefAction(action) ? (
    <Button asChild variant={variant}>
      <Link href={action.href}>{action.label}</Link>
    </Button>
  ) : (
    <Button variant={variant} onClick={action.onClick}>
      {action.label}
    </Button>
  );
}
