import { useTranslation } from 'react-i18next';

/**
 * Names a button for a screen reader, which does not see the card it is on:
 * "Annuler : rendez-vous avec Nadia Ben Ali". `other` is null once the account is gone.
 */
export function useActionName(other: string | null): (action: string) => string {
  const { t } = useTranslation();
  const name = other ?? t('appointments.deletedAccount');
  return (action) =>
    t('common.labelled', { label: action, value: t('appointments.named', { name }) });
}
