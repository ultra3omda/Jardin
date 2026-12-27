import { LocaleDirContext } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DirectionProvider } from '@klasso/ui-mobile';
import { isRtlLocale } from '@/lib/i18n';

/**
 * Direction of the layout in a browser, where it changes at once with the
 * language. On a phone the system sets it when the app starts.
 */
export function PageDirection({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  if (Platform.OS !== 'web') return <>{children}</>;
  const isRtl = isRtlLocale(i18n.language);
  const direction = isRtl ? 'rtl' : 'ltr';
  // `dir` exists in react-native-web only, hence not in the types of a View.
  const page = { dir: direction, style: { flex: 1 } };
  return (
    // The headers ask the navigation, which only knows the direction of the system.
    <LocaleDirContext.Provider value={direction}>
      {/* The icons that point the way people read ask the design system. */}
      <DirectionProvider value={isRtl}>
        <View {...page}>{children}</View>
      </DirectionProvider>
    </LocaleDirContext.Provider>
  );
}
