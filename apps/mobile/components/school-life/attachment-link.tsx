import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { OutsideLink } from '@/components/ui/outside-link';
import { isWebAddress } from './web-address';

/** Opens the file that goes with a homework, when there is one that can be opened. */
export function AttachmentLink({ address }: { address: string | null | undefined }) {
  const { t } = useTranslation();
  if (!address || !isWebAddress(address)) return null;
  return (
    <OutsideLink
      address={address}
      accessibilityLabel={t('homework.openAttachment')}
      style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}
    >
      <Text style={{ fontSize: 13, color: colors.action, fontWeight: '600' }}>
        📎 {t('homework.openAttachment')}
      </Text>
    </OutsideLink>
  );
}
