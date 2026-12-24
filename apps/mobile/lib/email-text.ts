import { isUndeliverableEmail } from '@ecole-saas/shared';
import type { TFunction } from 'i18next';

/** The address of an account, or that there is none: an import had to invent one. */
export function emailText(address: string, t: TFunction): string {
  return isUndeliverableEmail(address) ? t('accounts.noEmail') : address;
}
