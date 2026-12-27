import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Choice, ICON_SIZE, Icon, Text, readableOn } from '@klasso/ui-mobile';

import { SCHOOL_COLOURS } from '@/lib/tenant/school-colours';

const NAMES = Object.keys(SCHOOL_COLOURS) as (keyof typeof SCHOOL_COLOURS)[];
/** Large enough for a thumb. */
const SIZE = TOUCH_TARGET_PX.mobile;

interface ColourChoiceProps {
  /** `#rrggbb`; null leaves the school in the colours of Klasso. */
  value: string | null;
  onChange: (value: string | null) => void;
}

/** The colour of a school, touched rather than typed. Touching it again takes it back. */
export function ColourChoice({ value, onChange }: ColourChoiceProps) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('setup.colour')}>
      <Text variant="label">{t('setup.colour')}</Text>
      <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
        {t('setup.colourHint')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
        {NAMES.map((name) => {
          const colour = SCHOOL_COLOURS[name];
          const isChosen = colour === value;
          return (
            <Choice
              key={name}
              role="radio"
              isChosen={isChosen}
              onPress={() => onChange(isChosen ? null : colour)}
              accessibilityLabel={t(`setup.colours.${name}`)}
              style={{
                width: SIZE,
                height: SIZE,
                borderRadius: SIZE / 2,
                backgroundColor: colour,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isChosen ? (
                <Icon name="check" size={ICON_SIZE.button} color={readableOn(colour)} />
              ) : null}
            </Choice>
          );
        })}
      </View>
    </View>
  );
}
