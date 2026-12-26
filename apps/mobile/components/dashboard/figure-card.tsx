import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { KpiCard, Tap } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { FigureCard as Card } from '@/lib/dashboard/cards';
import { FIGURES } from '@/lib/dashboard/figures';
import { listOf } from '@/lib/i18n/punctuation';
import { useOpenScreen } from '@/lib/open-screen';

/** Two figures side by side. */
export const HALF_OF_LINE = { width: '47.5%', flexGrow: 1 } as const;

interface FigureCardProps {
  card: Card;
  overview: DashboardOverview;
}

/** One figure, which opens the list that it counts when the phone has one. */
export function FigureCard({ card, overview }: FigureCardProps) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const { figure, name = figure, route } = card;
  const label = t(`home.figures.${name}`);
  const { value, note } = FIGURES[figure](overview, t);
  const said = t('common.labelled', {
    label,
    value: listOf([value, note].filter((part) => part != null)),
  });
  const cell = <KpiCard label={label} value={value ?? ''} sub={note} />;
  if (!route) {
    return (
      <View accessible accessibilityLabel={said} style={HALF_OF_LINE}>
        {cell}
      </View>
    );
  }
  return (
    <Tap
      onPress={() => openScreen(route)}
      accessibilityLabel={said}
      style={{ ...HALF_OF_LINE, borderRadius: RADIUS_PX.container }}
    >
      {cell}
    </Tap>
  );
}
