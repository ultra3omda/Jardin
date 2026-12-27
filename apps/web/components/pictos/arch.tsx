import { cn } from '@/lib/utils';

import type { PictoName } from './drawings';
import { Picto } from './picto';

/**
 * The door of a school of Tunis: round at the top, standing on its step. The round of the top is
 * half of the width: more of it would take the soft corners of the foot away.
 */
const SIZES = {
  sm: { door: 'h-10 w-9 rounded-b-md rounded-t-[1.125rem]', sign: 'h-6 w-6' },
  md: { door: 'h-12 w-11 rounded-b-md rounded-t-[1.375rem]', sign: 'h-7 w-7' },
} as const;

interface ArchProps {
  picto: PictoName;
  /** The ground of the door: a tint of category, or the white of a card. */
  tint: string;
  size?: keyof typeof SIZES;
  className?: string;
}

/** A sign of Klasso in its door: how a subject is shown everywhere in the back-office. */
export function PictoArch({ picto, tint, size = 'md', className }: ArchProps) {
  const { door, sign } = SIZES[size];
  return (
    <span className={cn('flex shrink-0 items-center justify-center', door, tint, className)}>
      <Picto name={picto} className={cn(sign, 'mt-0.5')} />
    </span>
  );
}
