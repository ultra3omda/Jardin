import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors, fonts, readableOn } from '@klasso/ui-mobile';

/** Colours on which a name can be read; the settings of the school accept any other. */
const COLOURS = {
  teal: '#0b7375',
  blue: '#1d4ed8',
  green: '#15803d',
  purple: '#7e22ce',
  pink: '#be185d',
  red: '#b91c1c',
  orange: '#c2461f',
  slate: '#334155',
} as const;

const NAMES = Object.keys(COLOURS) as (keyof typeof COLOURS)[];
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
          const colour = COLOURS[name];
          const isChosen = colour === value;
          return (
            <Pressable
              key={name}
              onPress={() => onChange(isChosen ? null : colour)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen }}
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
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
