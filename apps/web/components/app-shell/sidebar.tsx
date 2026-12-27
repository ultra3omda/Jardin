'use client';

import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { cn } from '@/lib/utils';

import { DomainPanel } from './domain-panel';
import { DomainRail } from './domain-rail';
import { LanguageChoice } from './language-choice';
import { MenuHead } from './menu-head';
import { MenuSkeleton } from './menu-skeleton';
import { FOCUS_ON_NIGHT } from './on-night';
import { PhoneMenu } from './phone-menu';
import { SideMenu } from './side-menu';
import { useDomains } from './use-domains';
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
      <SideMenu label={t('mainNavigation')} />
      {open && (
        <PhoneMenu onClose={onClose}>
          <PhoneMenuContent onLogout={onLogout} onClose={onClose} />
        </PhoneMenu>
      )}
    </>
  );
}

/** On a phone the whole menu is in the drawer, with the person at the bottom. */
function PhoneMenuContent({ onLogout, onClose }: { onLogout: () => void; onClose: () => void }) {
  const { sections, page, domain: known, home, lookAt } = useDomains();
  // The drawer always has room for the pages of a domain: of the first one, if need be.
  const domain = known ?? sections[0];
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
            onSelect={lookAt}
            onNavigate={onClose}
          />
          <DomainPanel section={domain} currentHref={page?.item.href} onNavigate={onClose} />
        </div>
      )}
      <MenuFoot onLogout={onLogout} />
    </>
  );
}

/** At the bottom of the drawer: the person, the language, the way out. */
function MenuFoot({ onLogout }: { onLogout: () => void }) {
  const t = useTranslations('shell');

  return (
    <div className="border-t border-night-active px-3 py-3">
      <UserPill />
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
