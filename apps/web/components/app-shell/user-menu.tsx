'use client';

import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useId, useRef, useState } from 'react';

import { Link } from '@/i18n/routing';
import { useCloseOutside } from '@/lib/ui/use-close-outside';
import { cn } from '@/lib/utils';

import { LanguageChoice } from './language-choice';
import { Identity } from './user-pill';

/** A line of the menu: 44 pixels, the whole width. */
const LINE =
  'flex min-h-11 w-full items-center gap-3 px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

/**
 * The person at the end of the top bar. Everything that is theirs opens under their name: their
 * profile, their language, the way out.
 */
export function UserMenu({ onLogout }: { onLogout: () => void }) {
  const t = useTranslations('shell');
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useCloseOutside(wrapperRef, open, close);

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        close();
        buttonRef.current?.focus();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="flex min-h-11 shrink-0 items-center gap-2 rounded-full p-1 text-start ring-offset-page hover:bg-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:pe-3"
      >
        <Identity
          className="sr-only max-w-[180px] sm:not-sr-only"
          // The tint and the letters follow the colour of the school.
          initialsClassName="bg-primary/10 text-primary"
          nameClassName="text-foreground"
          roleClassName="text-muted-foreground"
        />
        <ChevronDown
          className={cn(
            'hidden h-4 w-4 shrink-0 text-muted-foreground sm:block',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id={panelId}
          // Changing language or signing out may ask a question first. It gives the focus back to
          // where it was, and by then this menu is closed: the name of the person is still there.
          onClickCapture={() => buttonRef.current?.focus()}
          className="absolute end-0 top-full z-50 mt-1 w-72 rounded-2xl border border-hairline bg-card py-2 shadow-floating duration-reveal ease-enter motion-safe:animate-in motion-safe:fade-in"
        >
          <Link href="/profile" onClick={close} className={LINE}>
            <UserRound className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            {t('pages.profile')}
          </Link>
          <div className="my-2 border-y border-hairline py-2">
            <LanguageChoice surface="card" />
          </div>
          <button type="button" onClick={onLogout} className={LINE}>
            <LogOut
              className="h-5 w-5 shrink-0 text-muted-foreground rtl:-scale-x-100"
              aria-hidden="true"
            />
            {t('signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
