import { Alert, Linking, Platform, Pressable, type PressableProps } from 'react-native';

import i18n from '@/lib/i18n';

interface OutsideLinkProps extends Omit<PressableProps, 'accessibilityRole' | 'onPress' | 'role'> {
  /** A page, a file, or a number written `tel:…`. */
  address: string;
}

const IN_ANOTHER_TAB = { target: 'blank', rel: 'noopener noreferrer' };

const isOnTheWeb = (address: string) => address.startsWith('http');

function open(address: string): void {
  Linking.openURL(address).catch(() => {
    // A tablet has no telephone: the number is still there to be read.
    if (isOnTheWeb(address)) Alert.alert(i18n.t('common.noBrowser'));
  });
}

/**
 * Opens something outside the app. In a browser it is a true link: pressing Enter on a plain
 * `Pressable` with this role does nothing, and it cannot be opened in another tab.
 */
export function OutsideLink({ address, ...props }: OutsideLinkProps) {
  const way =
    Platform.OS === 'web'
      ? { href: address, hrefAttrs: isOnTheWeb(address) ? IN_ANOTHER_TAB : undefined }
      : { onPress: () => open(address) };
  return <Pressable {...props} {...way} accessibilityRole="link" />;
}
