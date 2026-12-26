'use client';

import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

/** What each role is called; those who teach have another name in a nursery. */
function useRoleName(): (role: UserRole) => string {
  const ofSchool = useSchoolTexts('fields.roles');
  const ofKlasso = useTranslations('shell.roles');
  return (role) =>
    role === 'SUPER_ADMIN' || role === 'COMMERCIAL' ? ofKlasso(role) : ofSchool(role);
}

interface Props {
  variant: 'sidebar' | 'topbar';
}

/** Who is signed in. In the top bar, it leads to their profile. */
export function UserPill({ variant }: Props) {
  const t = useTranslations('shell');
  if (variant === 'sidebar') {
    return (
      <div className="flex items-center gap-3 px-3 py-1">
        <Identity
          initialsClassName="bg-night-active text-on-night"
          nameClassName="text-on-night"
          roleClassName="text-on-night-muted"
        />
      </div>
    );
  }
  return (
    <Link
      href="/profile"
      className="flex shrink-0 items-center gap-2 rounded-full p-1 ring-offset-page hover:bg-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:pe-4"
    >
      <span className="sr-only">{t('myProfile')} </span>
      <Identity
        className="sr-only max-w-[180px] sm:not-sr-only"
        // The tint and the letters follow the colour of the school.
        initialsClassName="bg-primary/10 text-primary"
        nameClassName="text-foreground"
        roleClassName="text-muted-foreground"
      />
    </Link>
  );
}

interface IdentityProps {
  className?: string;
  initialsClassName: string;
  nameClassName: string;
  roleClassName: string;
}

function Identity({ className, initialsClassName, nameClassName, roleClassName }: IdentityProps) {
  const user = useAuthStore((s) => s.user);
  const roleName = useRoleName();
  if (!user) return null;
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
          initialsClassName,
        )}
      >
        {initials}
      </span>
      <span className={cn('min-w-0', className)}>
        <span className={cn('block truncate text-sm font-semibold leading-5', nameClassName)}>
          {user.firstName} {user.lastName}
        </span>{' '}
        <span className={cn('block truncate text-xs leading-4', roleClassName)}>
          {roleName(user.role)}
        </span>
      </span>
    </>
  );
}
