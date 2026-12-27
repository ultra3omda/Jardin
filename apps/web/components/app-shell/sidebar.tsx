'use client';

import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DomainList } from './domain-list';
import { LanguageChoice } from './language-choice';
import { MenuHead } from './menu-head';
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
  const domains = useDomains();
  return (
    <>
      <MenuHead home={domains.home} onClose={onClose} />
      <DomainList domains={domains} onNavigate={onClose} />
      <MenuFoot onLogout={onLogout} />
    </>
  );
}

/** At the bottom of the drawer: the person, the language, the way out. */
function MenuFoot({ onLogout }: { onLogout: () => void }) {
  const t = useTranslations('shell');

  return (
    <div className="border-t border-hairline px-3 py-3">
      <UserPill />
      <div className="mt-2">
        <LanguageChoice />
      </div>
      <button
        type="button"
        onClick={onLogout}
        className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-full px-4 text-sm hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <LogOut className="h-5 w-5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
        {t('signOut')}
      </button>
    </div>
  );
}
