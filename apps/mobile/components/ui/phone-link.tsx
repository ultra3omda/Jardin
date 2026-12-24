import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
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
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 }}
    >
      <Ionicons name="call-outline" size={14} color={colors.teal[700]} />
      {/* Written from left to right in Arabic too, or its groups of digits change places. */}
      <Text
        style={{
          fontSize: 13,
          fontWeight: '600',
          color: colors.teal[700],
          writingDirection: 'ltr',
          textDecorationLine: 'underline',
        }}
      >
        {number}
      </Text>
    </OutsideLink>
  );
}
