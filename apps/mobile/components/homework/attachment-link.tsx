import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { Icon, Text } from '@klasso/ui-mobile';
import { isWebAddress } from '@/components/school-life/web-address';
import { OutsideLink } from '@/components/ui/outside-link';

/** Opens the file that goes with a homework, when there is one that can be opened. */
export function AttachmentLink({ address }: { address: string | null | undefined }) {
  const { t } = useTranslation();
  if (!address || !isWebAddress(address)) return null;
  return (
    <OutsideLink
      address={address}
      accessibilityLabel={t('homework.openAttachment')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 8,
        minHeight: TOUCH_TARGET_PX.mobile,
      }}
    >
      <Icon name="attach" tone="action" />
      <Text variant="hintStrong" tone="action" style={{ textDecorationLine: 'underline' }}>
        {t('homework.openAttachment')}
      </Text>
    </OutsideLink>
  );
}
