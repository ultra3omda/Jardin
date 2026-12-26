import { STATUS_SHAPE, type StatusRole, type StatusShape } from '@ecole-saas/shared';
import { Check, Clock, Info, Minus, Moon, TriangleAlert, type LucideIcon } from 'lucide-react';

const SHAPES: Record<StatusShape, LucideIcon> = {
  check: Check,
  clock: Clock,
  alert: TriangleAlert,
  info: Info,
  moon: Moon,
  minus: Minus,
};

interface Props {
  role: StatusRole;
  className?: string;
  strokeWidth?: number;
}

/**
 * The shape of a meaning, for those who do not see its colour (`STATUS_SHAPE`). It goes with a
 * word and is not read out: the word says it.
 */
export function StatusIcon({ role, className, strokeWidth }: Props) {
  const Shape = SHAPES[STATUS_SHAPE[role]];
  return <Shape className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
