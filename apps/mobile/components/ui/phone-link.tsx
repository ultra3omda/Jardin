import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { Icon, Text } from '@klasso/ui-mobile';
import { OutsideLink } from './outside-link';

/** Everything that people write around the digits of a number. */
const NOT_DIALLED = /[^\d+]/g;

/** A phone number that a touch calls. */
export function PhoneLink({ number }: { number: string }) {
  const { t } = useTranslation();
  return (
    <OutsideLink
      address={`tel:${number.replace(NOT_DIALLED, '')}`}
      accessibilityLabel={t('common.callNumber', { number })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: TOUCH_TARGET_PX.mobile,
      }}
    >
      <Icon name="phone" tone="action" />
      {/* Written from left to right in Arabic too, or its groups of digits change places. */}
      <Text
        variant="hintStrong"
        tone="action"
        style={{ writingDirection: 'ltr', textDecorationLine: 'underline' }}
      >
        {number}
      </Text>
    </OutsideLink>
  );
}
