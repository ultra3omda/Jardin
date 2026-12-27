'use client';

import { useTranslations } from 'next-intl';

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

/** Who is signed in, at the bottom of the menu of a phone. */
export function UserPill() {
  return (
    <div className="flex items-center gap-3 px-3 py-1">
      <Identity
        initialsClassName="bg-primary/10 text-primary"
        nameClassName="text-foreground"
        roleClassName="text-muted-foreground"
      />
    </div>
  );
}

interface IdentityProps {
  className?: string;
  initialsClassName: string;
  nameClassName: string;
  roleClassName: string;
}

/** The initials of the person, their name, and what they are at the school. */
export function Identity({
  className,
  initialsClassName,
  nameClassName,
  roleClassName,
}: IdentityProps) {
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
