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

import { DomainPanel } from './domain-panel';
import { DomainRail } from './domain-rail';
import { LanguageChoice } from './language-choice';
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
        className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col bg-navy-900 text-[#c8cdd6] lg:flex"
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
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const tenant = useAuthStore((s) => s.tenant);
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
      <div className="flex items-center justify-between border-b border-white/5 pe-2">
        <Link
          href={home}
          onClick={onClose}
          className="flex min-w-0 flex-1 items-center gap-3 px-5 py-5"
        >
          <SchoolMark logoUrl={brandOf(tenant?.brand).logoUrl} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="font-serif text-[17px] font-bold text-white">
              {tCommon('appName')}
            </span>
            {tenant && <span className="truncate text-[11px] text-navy-500">{tenant.name}</span>}
          </span>
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-white/5 hover:text-white"
            aria-label={t('closeMenu')}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        <DomainRail
          sections={sections}
          activeId={domain?.id ?? ''}
          onSelect={(id) => setLooking({ from: pathname, domain: id })}
        />
        <DomainPanel section={domain} currentHref={page?.item.href} onNavigate={onClose} />
      </div>

      <div className="mx-3 my-2 border-t border-white/5 px-2 py-3">
        <UserPill variant="sidebar" />
        <div className="mt-2">
          <LanguageChoice />
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-1 flex w-full items-center gap-2.5 px-2 py-1.5 text-xs hover:text-white"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {t('signOut')}
        </button>
      </div>
    </>
  );
}
