'use client';

import { brandOf } from '@ecole-saas/shared';
import { LogOut, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { currentPage } from '@/lib/nav/current-page';
import { useMenu } from '@/lib/nav/use-menu';
import { cn } from '@/lib/utils';

import { DomainPanel } from './domain-panel';
import { DomainRail } from './domain-rail';
import { LanguageChoice } from './language-choice';
import { MenuSkeleton } from './menu-skeleton';
import { FOCUS_ON_NIGHT } from './on-night';
import { PhoneMenu } from './phone-menu';
import { SchoolMark } from './school-mark';
import { UserPill } from './user-pill';

interface Props {
  onLogout: () => void;
  /** Whether the menu is open on a phone. A large screen always shows it, at the side. */
  open?: boolean;
  onClose?: () => void;
}

/** The menu of the back-office: at the side of a large screen, over the page on a small one. */
export function Sidebar({ onLogout, open = false, onClose = () => {} }: Props) {
  const t = useTranslations('shell');
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  return (
    <>
      <aside
        aria-label={t('mainNavigation')}
        className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col bg-night text-on-night lg:flex"
      >
        <MenuContent onLogout={onLogout} />
      </aside>
      {open && (
        <PhoneMenu onClose={onClose}>
          <MenuContent onLogout={onLogout} onClose={onClose} />
        </PhoneMenu>
      )}
    </>
  );
}

interface MenuContentProps {
  onLogout: () => void;
  /** Given to the menu of a phone, which goes away once a page is chosen. */
  onClose?: () => void;
}

function MenuContent({ onLogout, onClose }: MenuContentProps) {
  const pathname = usePathname() ?? '';
  const [looking, setLooking] = useState({ from: pathname, domain: '' });

  const sections = useMenu();
  const page = currentPage(sections, pathname);
  // The domain the person looks at from this page, until they go to another one.
  const domain =
    sections.find(({ id }) => looking.from === pathname && id === looking.domain) ??
    page?.section ??
    sections[0];
  const home = sections[0]?.items[0]?.href ?? '/dashboard';

  return (
    <>
      <MenuHead home={home} onClose={onClose} />
      {sections.length === 0 ? (
        <MenuSkeleton />
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <DomainRail
            sections={sections}
            activeId={domain?.id ?? ''}
            onSelect={(id) => setLooking({ from: pathname, domain: id })}
          />
          <DomainPanel section={domain} currentHref={page?.item.href} onNavigate={onClose} />
        </div>
      )}
      <MenuFoot onLogout={onLogout} />
    </>
  );
}

/** The school, which leads to the first page, and the button that closes the menu of a phone. */
function MenuHead({ home, onClose }: { home: string; onClose?: () => void }) {
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const tenant = useAuthStore((s) => s.tenant);

  return (
    <div className="flex items-center justify-between border-b border-night-active pe-2">
      <Link
        href={home}
        onClick={onClose}
        className={cn('flex min-w-0 flex-1 items-center gap-3 px-5 py-4', FOCUS_ON_NIGHT)}
      >
        <SchoolMark logoUrl={brandOf(tenant?.brand).logoUrl} />
        <span className="flex min-w-0 flex-col">
          {/* Fraunces writes the title of a page, and the word « Klasso ». */}
          <span className="font-display text-lg font-semibold leading-6 rtl:font-display-ar rtl:text-xl">
            {tCommon('appName')}
          </span>
          {tenant && (
            <span className="truncate text-sm leading-5 text-on-night-muted">{tenant.name}</span>
          )}
        </span>
      </Link>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-night-active',
            FOCUS_ON_NIGHT,
          )}
          aria-label={t('closeMenu')}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** At the bottom: the person, the language, the way out. */
function MenuFoot({ onLogout }: { onLogout: () => void }) {
  const t = useTranslations('shell');

  return (
    <div className="border-t border-night-active px-3 py-3">
      <UserPill variant="sidebar" />
      <div className="mt-2">
        <LanguageChoice />
      </div>
      <button
        type="button"
        onClick={onLogout}
        className={cn(
          'mt-1 flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm hover:bg-night-active',
          FOCUS_ON_NIGHT,
        )}
      >
        <LogOut className="h-5 w-5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
        {t('signOut')}
      </button>
    </div>
  );
}
