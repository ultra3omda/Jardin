import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Choice, colors, fonts, readableOn } from '@klasso/ui-mobile';

import { SCHOOL_COLOURS } from '@/lib/tenant/school-colours';

const NAMES = Object.keys(SCHOOL_COLOURS) as (keyof typeof SCHOOL_COLOURS)[];
/** Large enough for a thumb. */
const SIZE = 48;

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
      <Text style={{ fontSize: 13, fontFamily: fonts.bodySemibold, color: colors.ink[700] }}>
        {t('setup.colour')}
      </Text>
      <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.ink[500], marginTop: 2 }}>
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
              {isChosen ? <Ionicons name="checkmark" size={24} color={readableOn(colour)} /> : null}
            </Choice>
          );
        })}
      </View>
    </View>
  );
}
