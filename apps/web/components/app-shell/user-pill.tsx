'use client';

import { Link } from '@/i18n/routing';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { cn } from '@/lib/utils';

/** Those who teach are not here: a nursery has its own word for them. */
const ROLE_LABELS: Record<Exclude<UserRole, 'TEACHER'>, string> = {
  SUPER_ADMIN: 'Équipe Klasso',
  COMMERCIAL: 'Commercial',
  SCHOOL_ADMIN: 'Direction',
  PARENT: 'Parent',
  STAFF: 'Personnel',
};

interface Props {
  variant: 'sidebar' | 'topbar';
}

/** Who is signed in. In the top bar, it leads to their profile. */
export function UserPill({ variant }: Props) {
  if (variant === 'sidebar') {
    return (
      <div className="flex items-center gap-2.5">
        <Identity nameClassName="text-white" roleClassName="text-navy-500" />
      </div>
    );
  }
  return (
    <Link
      href="/profile"
      className="flex shrink-0 items-center gap-2.5 rounded-full bg-surface p-1 shadow-sm transition-shadow hover:shadow-md sm:py-1.5 sm:pe-4 sm:ps-3"
    >
      <span className="sr-only">Mon profil : </span>
      <Identity
        className="sr-only max-w-[180px] sm:not-sr-only"
        nameClassName="text-ink-900"
        roleClassName="text-ink-500"
      />
    </Link>
  );
}

interface IdentityProps {
  className?: string;
  nameClassName: string;
  roleClassName: string;
}

function Identity({ className, nameClassName, roleClassName }: IdentityProps) {
  const user = useAuthStore((s) => s.user);
  const { teacher } = useSchoolTerms();
  if (!user) return null;
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
  return (
    <>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-ambre-action to-ambre-700 text-xs font-bold text-white"
      >
        {initials}
      </span>
      <span className={cn('min-w-0 leading-tight', className)}>
        <span className={cn('block truncate text-[13px] font-semibold', nameClassName)}>
          {user.firstName} {user.lastName}
        </span>{' '}
        <span className={cn('block text-[11px]', roleClassName)}>
          {user.role === 'TEACHER' ? teacher : ROLE_LABELS[user.role]}
        </span>
      </span>
    </>
  );
}
