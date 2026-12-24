import { LocaleDirContext } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isRtlLocale } from '@/lib/i18n';

/**
 * Direction of the layout in a browser, where it changes at once with the
 * language. On a phone the system sets it when the app starts.
 */
export function PageDirection({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  if (Platform.OS !== 'web') return <>{children}</>;
  const direction = isRtlLocale(i18n.language) ? 'rtl' : 'ltr';
  // `dir` exists in react-native-web only, hence not in the types of a View.
  const page = { dir: direction, style: { flex: 1 } };
  return (
    // The headers ask the navigation, which only knows the direction of the system.
    <LocaleDirContext.Provider value={direction}>
      <View {...page}>{children}</View>
    </LocaleDirContext.Provider>
  );
}
