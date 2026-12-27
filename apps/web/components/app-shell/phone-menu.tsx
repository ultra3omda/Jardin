'use client';

import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';

import { useModalDialog } from '@/components/ui/use-modal-dialog';

/** From this width on (`lg`), the menu has its place at the side of the page. */
const WIDE_SCREEN = '(min-width: 1024px)';

interface Props {
  onClose: () => void;
  children: ReactNode;
}

/**
 * The menu over the page, in the colours it has at the side of a large screen. It slides in from
 * the side where reading starts, and simply appears for somebody who asked for less movement.
 * To render only while it is open.
 */
export function PhoneMenu({ onClose, children }: Props) {
  const t = useTranslations('shell');
  const dialogProps = useModalDialog({ onClose });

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
      <div className="flex h-full w-[88vw] max-w-xs flex-col bg-night text-on-night shadow-modal duration-surface ease-enter motion-safe:animate-in motion-safe:slide-in-from-left motion-safe:rtl:slide-in-from-right">
        {children}
      </div>
    </dialog>
  );
}
