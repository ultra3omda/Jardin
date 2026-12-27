import { initialsOf } from '@/lib/ui/initials';
import { cn } from '@/lib/utils';

interface Props {
  student: { firstName: string; lastName: string; photoUrl: string | null };
  /** Side of the picture, in pixels. */
  size?: number;
  className?: string;
}

const LIST_SIZE = 36;
/** From this side on, the initials are those of a portrait at the head of a page. */
const PORTRAIT_FROM = 56;

/**
 * Photo of a pupil, or their initials on the pale tint of the action colour, the same for every
 * pupil (design-system/klasso/MASTER.md § 7.3). The name is said beside it.
 */
export function StudentAvatar({ student, size = LIST_SIZE, className }: Props) {
  const { firstName, lastName, photoUrl } = student;
  const side = { width: size, height: size };
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt=""
        {...side}
        style={side}
        loading="lazy"
        decoding="async"
        className={cn('shrink-0 rounded-full object-cover', className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary',
        size >= PORTRAIT_FROM ? 'text-lg' : 'text-xs',
        className,
      )}
      style={side}
    >
      {initialsOf(firstName, lastName)}
    </span>
  );
}
