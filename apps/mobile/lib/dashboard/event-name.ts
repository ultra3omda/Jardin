import type { TFunction } from 'i18next';

import i18n from '@/lib/i18n';
import type fr from '@/lib/i18n/locales/fr';

type EventCode = keyof (typeof fr)['home']['events'];

const isNamed = (code: string): code is EventCode => i18n.exists(`home.events.${code}`);

/**
 * What somebody did, in the words of the reader: `student.updated` is "Élève modifié". The code
 * itself when this version of the app does not know it. The files of texts write a dot as `_`.
 */
export function eventName(action: string, t: TFunction): string {
  const code = action.replace(/\./g, '_');
  return isNamed(code) ? t(`home.events.${code}`) : action;
}
