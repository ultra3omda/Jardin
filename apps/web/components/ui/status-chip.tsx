import {
  isFilledStatus,
  statusRoleOf,
  type StatusDomain,
  type StatusRole,
} from '@ecole-saas/shared';
import type { ReactNode } from 'react';

import { StatusIcon } from '@/components/ui/status-icon';
import { cn } from '@/lib/utils';

/** The pale look of each meaning, for what shows a status without being a chip: a segment, a dot. */
export const STATUS_SOFT_CLASS: Record<StatusRole, string> = {
  positive: 'bg-positive-soft text-positive',
  caution: 'bg-caution-soft text-caution',
  negative: 'bg-negative-soft text-negative',
  info: 'bg-info-soft text-info',
  rest: 'bg-rest-soft text-rest',
  neutral: 'bg-neutral-soft text-neutral',
};

const FILLED: Record<StatusRole, string> = {
  positive: 'bg-positive-solid text-positive-on-solid',
  caution: 'bg-caution-solid text-caution-on-solid',
  negative: 'bg-negative-solid text-negative-on-solid',
  info: 'bg-info-solid text-info-on-solid',
  rest: 'bg-rest-solid text-rest-on-solid',
  neutral: 'bg-neutral-solid text-neutral-on-solid',
};

const SIZE = {
  /** 12 / 16: in a table, a list, a card. */
  sm: 'min-h-6 gap-1.5 pe-2.5 ps-2 text-xs',
  /** 14 / 20: alone at the top of a page. */
  md: 'min-h-7 gap-1.5 pe-3 ps-2.5 text-sm',
} as const;

const SHAPE_SIZE = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4' } as const;
/** A shape of 14 pixels needs a thicker line to be told from its neighbours. */
const SHAPE_STROKE = 2.5;

/**
 * The mark of a meaning before a line that says the rest in words: its shape, in its colour, on
 * its soft background. Not read out: the line beside it is.
 */
export function StatusMark({ role, className }: { role: StatusRole; className?: string }) {
  return (
    <span
      data-status={role}
      aria-hidden="true"
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
        STATUS_SOFT_CLASS[role],
        className,
      )}
    >
      <StatusIcon role={role} className="h-4 w-4" strokeWidth={SHAPE_STROKE} />
    </span>
  );
}

/** One of the six meanings, or a status of the database, whose meaning `STATUS_ROLE` knows. */
type Meaning =
  | { role: StatusRole; domain?: never; value?: never }
  | { domain: StatusDomain; value: string; role?: never };

export type StatusChipProps = Meaning & {
  /** The word of the status, in the language of the page. */
  children: ReactNode;
  /** Seen before it is read. By default, only the gravest states of a domain are. */
  filled?: boolean;
  size?: keyof typeof SIZE;
  /** For a status that changes under the finger: it is read out when it does. */
  announce?: boolean;
  className?: string;
};

/**
 * A status: a shape, a word and a colour, never the colour alone
 * (design-system/klasso/MASTER.md § 4.2).
 *
 *   <StatusChip domain="invoice" value={invoice.status}>{t(`status.${invoice.status}`)}</StatusChip>
 *   <StatusChip role="caution">{t('toReview')}</StatusChip>
 */
export function StatusChip(props: StatusChipProps) {
  const { children, size = 'sm', announce = false, className } = props;
  const role = props.role ?? statusRoleOf(props.domain, props.value);
  const isFilled = props.filled ?? (!props.role && isFilledStatus(props.domain, props.value));

  return (
    <span
      data-status={role}
      role={announce ? 'status' : undefined}
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full font-semibold',
        SIZE[size],
        isFilled ? FILLED[role] : STATUS_SOFT_CLASS[role],
        className,
      )}
    >
      <StatusIcon
        role={role}
        className={cn('shrink-0', SHAPE_SIZE[size])}
        strokeWidth={SHAPE_STROKE}
      />
      {children}
    </span>
  );
}
