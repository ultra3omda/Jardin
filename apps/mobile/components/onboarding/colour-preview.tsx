import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text, ThemeProvider, buildTheme, semantic, useTheme } from '@klasso/ui-mobile';

/** A screen reader skips what only shows how the colour looks. */
const UNSEEN = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
} as const;

/**
 * What the colour being chosen does to a button and to a chip, as every screen of the school
 * will show them: the real ones, not a band of colour. A colour too pale to write with is said to
 * be darkened for the texts, and shown so.
 */
export function ColourPreview({ colour }: { colour: string | null }) {
  const { t } = useTranslation();
  const current = useTheme();
  const theme = colour ? buildTheme(colour) : current;
  const isDarkened = theme.primaryText.toLowerCase() !== theme.primary.toLowerCase();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label">{t('setup.preview.title')}</Text>
      <View
        {...UNSEEN}
        pointerEvents="none"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          padding: 16,
          borderWidth: 1,
          borderColor: semantic.hairline,
          borderRadius: RADIUS_PX.container,
          backgroundColor: semantic.card,
        }}
      >
        <ThemeProvider value={theme}>
          {/* Neither a finger nor the keyboard reaches it: it is there to be looked at. */}
          <Button label={t('setup.preview.button')} focusable={false} />
        </ThemeProvider>
        <View
          style={{
            paddingVertical: 4,
            paddingHorizontal: 12,
            borderRadius: RADIUS_PX.pill,
            backgroundColor: theme.primaryTint,
          }}
        >
          <Text variant="chip" style={{ color: theme.primaryText }}>
            {t('setup.preview.chip')}
          </Text>
        </View>
      </View>
      {isDarkened ? (
        <Text variant="hint" tone="muted">
          {t('setup.preview.darker')}
        </Text>
      ) : null}
    </View>
  );
}
