'use client';

import { Menu, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/routing';
import { navToCommands } from '@/lib/nav/commands';
import { useMenu } from '@/lib/nav/use-menu';
import { leaveOnceAgreed } from '@/lib/ui/unsaved-work';
import { useCommandPalette } from '@/lib/ui/use-command-palette';

import { CommandPalette, useSearchLabel } from './command-palette';
import { NotificationBell } from './notification-bell';
import { UserMenu } from './user-menu';

interface Props {
  /** Opens the menu of a phone; a large screen always shows it, at the side. */
  onMenuClick: () => void;
  isMenuOpen: boolean;
  onLogout: () => void;
}

/** The bar above every page, laid on the paper: the search, the bell, the person. */
export function Topbar({ onMenuClick, isMenuOpen, onLogout }: Props) {
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const { open, setOpen } = useCommandPalette();
  const searchLabel = useSearchLabel();
  const router = useRouter();
  const commands = navToCommands(useMenu());
  // Never drawn by the server: the frame appears once the session is open.
  const isMac = /mac/i.test(navigator.platform);

  return (
    <header className="relative flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6 lg:px-8">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onMenuClick}
        aria-label={t('openMenu')}
        aria-haspopup="dialog"
        aria-expanded={isMenuOpen}
        className="shrink-0 text-foreground ring-offset-page hover:bg-sunken lg:hidden"
      >
        <Menu className="h-6 w-6" aria-hidden="true" />
      </Button>

      {/* It opens the search and looks like the field it leads to. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={searchLabel}
        aria-haspopup="dialog"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-control bg-card px-3 text-sm text-muted-foreground ring-offset-page hover:border-control-strong hover:text-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:max-w-xl"
      >
        <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="truncate">{tCommon('search')}…</span>
        <kbd
          dir="ltr"
          className="ms-auto hidden rounded-sm border border-hairline bg-sunken px-1.5 font-sans text-xs sm:inline"
        >
          {isMac ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>

      <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <NotificationBell />
        <UserMenu onLogout={onLogout} />
      </div>

      <CommandPalette
        open={open}
        commands={commands}
        onClose={() => setOpen(false)}
        onNavigate={(href) => leaveOnceAgreed(() => router.push(href))}
      />
    </header>
  );
}
