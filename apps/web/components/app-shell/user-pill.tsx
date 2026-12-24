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
      <span className="sr-only">{t('myProfile')} </span>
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
  const roleName = useRoleName();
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
        <span className={cn('block text-[11px]', roleClassName)}>{roleName(user.role)}</span>
      </span>
    </>
  );
}
