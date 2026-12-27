import { RADIUS_PX, isHexColor } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import {
  Button,
  Card,
  ICON_SIZE,
  Icon,
  StatusChip,
  Text,
  ThemeProvider,
  buildTheme,
  contrastRatio,
  semantic,
  type IconName,
  type Theme,
} from '@klasso/ui-mobile';

interface LookPreviewProps {
  /** The main colour as it is typed. */
  typed: string;
  /** The one the school shows today: drawn while what is typed is not a colour yet. */
  inPlace: string;
}

/** Shown, never pressed nor read out one by one: the frame says what it is. */
const UNSEEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
} as const;

/**
 * What the main colour becomes on real components: a filled button, a link, the chosen tab. The
 * chip of a status is there to show that it keeps its own colour (pages/parametres.md).
 */
export function LookPreview({ typed, inPlace }: LookPreviewProps) {
  const { t } = useTranslation();
  const theme = buildTheme(isHexColor(typed) ? typed : inPlace);
  return (
    <ThemeProvider value={theme}>
      <Card style={{ gap: 16 }}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('settings.preview.label')}
          style={{ gap: 16, pointerEvents: 'none' }}
        >
          <View {...UNSEEN} style={{ gap: 16 }}>
            <Button label={t('settings.preview.button')} focusable={false} />
            <Text variant="hint" tone="action" style={{ textDecorationLine: 'underline' }}>
              {t('settings.preview.link')}
            </Text>
            <View style={TABS}>
              <Tab icon="home" name={t('settings.preview.tab')} isChosen />
              <Tab icon="book" name={t('settings.preview.otherTab')} isChosen={false} />
            </View>
          </View>
        </View>
        <DarkerShade theme={theme} />
        <View style={{ gap: 8 }}>
          <StatusChip domain="attendance" value="PRESENT" label={t('rollCall.status.PRESENT')} />
          <Text variant="hint" tone="muted">
            {t('settings.preview.statuses')}
          </Text>
        </View>
      </Card>
    </ThemeProvider>
  );
}

const TABS: ViewStyle = {
  flexDirection: 'row',
  paddingVertical: 8,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.control,
};

/** A tab as the bar at the bottom draws it: the chosen one takes the colour on its icon and its name. */
function Tab({ icon, name, isChosen }: { icon: IconName; name: string; isChosen: boolean }) {
  const tone = isChosen ? 'action' : 'muted';
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Icon name={icon} size={ICON_SIZE.button} tone={tone} />
      <Text variant="chip" tone={tone} style={{ textAlign: 'center' }}>
        {name}
      </Text>
    </View>
  );
}

const SHADE_SIDE = 20;
/** What a text needs against the paper to be read (WCAG 2.1 AA). */
const READING = 4.5;

/** A colour too pale to write with: the shade that the texts take is shown next to why. */
function DarkerShade({ theme }: { theme: Theme }) {
  const { t } = useTranslation();
  if (contrastRatio(theme.primary, semantic.page) >= READING) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View
        style={{
          width: SHADE_SIDE,
          height: SHADE_SIDE,
          borderRadius: RADIUS_PX.mark,
          backgroundColor: theme.primaryText,
        }}
      />
      <Text variant="hint" tone="muted" style={{ flex: 1 }}>
        {t('settings.preview.darker')}
      </Text>
    </View>
  );
}
