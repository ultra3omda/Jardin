import { Alert } from 'react-native';

import i18n, { setAppLanguage, type AppLanguage } from './index';

/** Puts the app in another language. A phone has to open it again before its pages turn. */
export async function changeLanguage(code: AppLanguage): Promise<void> {
  const { rtlChanged } = await setAppLanguage(code);
  if (rtlChanged) Alert.alert(i18n.t('profile.restart.title'), i18n.t('profile.restart.text'));
}
