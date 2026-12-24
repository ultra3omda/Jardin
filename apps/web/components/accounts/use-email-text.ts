import { isUndeliverableEmail } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

/** The address of an account, or that there is none: an import had to invent one. */
export function useEmailText(): (address: string) => string {
  const t = useTranslations('accounts');
  return (address) => (isUndeliverableEmail(address) ? t('noEmail') : address);
}
