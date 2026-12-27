'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';

import { useModalDialog } from '@/components/ui/use-modal-dialog';
import { bringIntoView } from '@/lib/ui/bring-into-view';

/** From this width on (`lg`), the menu has its place at the side of the page. */
const WIDE_SCREEN = '(min-width: 1024px)';

interface Props {
  onClose: () => void;
  children: ReactNode;
}

/**
 * The menu over the page, as it is at the side of a large screen. It slides in from
 * the side where reading starts, and simply appears for somebody who asked for less movement.
 * To render only while it is open.
 */
export function PhoneMenu({ onClose, children }: Props) {
  const t = useTranslations('shell');
  const dialogProps = useModalDialog({ onClose });
  const panel = useRef<HTMLDivElement>(null);

  // Before it is shown, a dialog cannot be scrolled: this runs once it is.
  useEffect(() => {
    bringIntoView(panel.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? null);
  }, []);

  // Hidden by the style but still open, it would leave a page that nobody can click on.
  useEffect(() => {
    const wideScreen = window.matchMedia(WIDE_SCREEN);
    const closeIfWide = () => {
      if (wideScreen.matches) onClose();
    };
    wideScreen.addEventListener('change', closeIfWide);
    return () => wideScreen.removeEventListener('change', closeIfWide);
  }, [onClose]);

  return (
    <dialog
      {...dialogProps}
      aria-label={t('menu')}
      className="fixed inset-0 !m-0 h-full max-h-none w-full max-w-none bg-scrim p-0 backdrop:bg-transparent lg:hidden"
    >
      <div
        ref={panel}
        className="flex h-full w-[88vw] max-w-xs flex-col rounded-e-[2rem] bg-card text-foreground shadow-modal duration-surface ease-enter motion-safe:animate-in motion-safe:slide-in-from-left motion-safe:rtl:slide-in-from-right"
      >
        {children}
      </div>
    </dialog>
  );
}
