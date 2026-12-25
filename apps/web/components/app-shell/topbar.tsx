'use client';

import { Menu, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useRouter } from '@/i18n/routing';
import { navToCommands } from '@/lib/nav/commands';
import { useMenu } from '@/lib/nav/use-menu';
import { leaveOnceAgreed } from '@/lib/ui/unsaved-work';
import { useCommandPalette } from '@/lib/ui/use-command-palette';

import { CommandPalette, useSearchLabel } from './command-palette';
import { NotificationBell } from './notification-bell';
import { UserPill } from './user-pill';

interface Props {
  /** Opens the menu of a phone; a large screen always shows it, at the side. */
  onMenuClick: () => void;
  isMenuOpen: boolean;
}

export function Topbar({ onMenuClick, isMenuOpen }: Props) {
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const { open, setOpen } = useCommandPalette();
  const searchLabel = useSearchLabel();
  const router = useRouter();
  const commands = navToCommands(useMenu());
  // Never drawn by the server: the frame appears once the session is open.
  const isMac = /mac/i.test(navigator.platform);

  return (
    <header className="relative flex items-center gap-2 bg-paper-50 px-4 py-4 sm:gap-4 sm:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label={t('openMenu')}
        aria-haspopup="dialog"
        aria-expanded={isMenuOpen}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-500 shadow-sm hover:text-ink-900 lg:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={searchLabel}
        aria-haspopup="dialog"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-surface px-4 py-2.5 text-[13px] text-ink-500 shadow-sm hover:text-ink-900"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{tCommon('search')}…</span>
        <kbd
          dir="ltr"
          className="ms-auto hidden rounded border border-border px-1.5 font-sans text-[11px] sm:inline"
        >
          {isMac ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>

      <NotificationBell />
      <UserPill variant="topbar" />

      <CommandPalette
        open={open}
        commands={commands}
        onClose={() => setOpen(false)}
        onNavigate={(href) => leaveOnceAgreed(() => router.push(href))}
      />
    </header>
  );
}
