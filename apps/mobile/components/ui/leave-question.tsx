import { useNavigation, usePreventRemove, type NavigationAction } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@klasso/ui-mobile';

/** How long somebody who leaves waits for what is being saved, before they are asked. */
const PATIENCE_MS = 2_000;

interface LeaveQuestionProps {
  /** Something on the page would be lost. */
  isUnsaved: boolean;
  /** It is on its way to the server. */
  isSaving?: boolean;
}

/**
 * Asks before what is not saved is lost: with the arrow of the bar, the gesture, the button of
 * the phone or "Annuler". A page that leads elsewhere once it is saved goes there without a
 * question. The back button of a browser is not held: the navigation only hears of it afterwards.
 * Behind another page, it stays as it is without a question: nobody is there to answer.
 */
export function LeaveQuestion({ isUnsaved, isSaving = false }: LeaveQuestionProps) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [exit, setExit] = useState<NavigationAction | null>(null);
  const isLate = useIsLate(exit !== null && isSaving);
  usePreventRemove(isUnsaved, ({ data }) => {
    if (navigation.isFocused()) setExit(data.action);
  });

  // Somebody who opened another page in the meantime no longer waits to leave this one.
  useEffect(() => navigation.addListener('blur', () => setExit(null)), [navigation]);

  useEffect(() => {
    if (exit && !isUnsaved) navigation.dispatch(exit);
  }, [exit, isUnsaved, navigation]);

  return (
    <ConfirmDialog
      visible={exit !== null && isUnsaved && (isLate || !isSaving)}
      title={t('common.leaveQuestion')}
      message={t('common.leaveText')}
      confirmLabel={t('common.leaveWithoutSaving')}
      cancelLabel={t('common.stay')}
      destructive
      onConfirm={() => {
        setExit(null);
        // The navigation remembers that it was held once, and lets it through.
        if (exit) navigation.dispatch(exit);
      }}
      onCancel={() => setExit(null)}
    />
  );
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
