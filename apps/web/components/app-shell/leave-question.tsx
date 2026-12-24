'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useUnsavedWork } from '@/lib/ui/unsaved-work';
import { useWatchedExits } from '@/lib/ui/use-watched-exits';

/** How long somebody who leaves waits for what is being saved, before they are asked. */
const PATIENCE_MS = 2_000;

/**
 * Asks before what is not saved is lost. The browser only does so when the tab is closed: from
 * one page of the site to another, nothing is loaded again and it does not notice.
 */
export function LeaveQuestion() {
  const t = useTranslations('common');
  const { holders, asked } = useUnsavedWork();
  const isHolding = holders.size > 0;
  const isBeingSaved = isHolding && [...holders.values()].every((held) => held === 'saving');
  const isLate = useIsLate(asked !== null && isBeingSaved);
  useWatchedExits(isHolding);
  useExitOnceSaved(asked, isHolding, isBeingSaved);

  return (
    <ConfirmDialog
      open={asked !== null && isHolding && (isLate || !isBeingSaved)}
      title={t('leaveQuestion')}
      description={t('leaveText')}
      confirmLabel={t('leaveWithoutSaving')}
      cancelLabel={t('stay')}
      destructive
      onConfirm={() => {
        forget();
        asked?.();
      }}
      onCancel={forget}
    />
  );
}

const forget = () => useUnsavedWork.setState({ asked: null });

/** Leads where the person asked to go as soon as nothing is left to lose. */
function useExitOnceSaved(asked: (() => void) | null, isHolding: boolean, isBeingSaved: boolean) {
  const wasBeingSaved = useRef(false);
  useEffect(() => {
    if (asked && !isHolding) {
      forget();
      // Otherwise the page went away by itself, and they are elsewhere already.
      if (wasBeingSaved.current) asked();
    }
    wasBeingSaved.current = isBeingSaved;
  }, [asked, isHolding, isBeingSaved]);
}

function useIsLate(isWaiting: boolean): boolean {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    if (!isWaiting) return undefined;
    const patience = setTimeout(() => setIsLate(true), PATIENCE_MS);
    return () => {
      clearTimeout(patience);
      setIsLate(false);
    };
  }, [isWaiting]);
  return isLate;
}
