import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { KpiCard } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { FigureCard as Card } from '@/lib/dashboard/cards';
import { FIGURES } from '@/lib/dashboard/figures';
import { listOf } from '@/lib/i18n/punctuation';
import { openScreen } from '@/lib/open-screen';

/** Two cards side by side. */
export const HALF_OF_LINE = { width: '47.5%', flexGrow: 1 } as const;

interface FigureCardProps {
  card: Card;
  overview: DashboardOverview;
  isNursery: boolean;
}

/** One figure, which opens the list that it counts. */
export function FigureCard({ card, overview, isNursery }: FigureCardProps) {
  const { t } = useTranslation();
  const { figure, name = figure, variant, icon, route } = card;
  const label = t(`home.figures.${name}`);
  const { value, note } = FIGURES[figure](overview, { t, isNursery });
  const said = listOf([value, note].filter((part) => part != null));
  return (
    <Pressable
      onPress={route ? () => openScreen(route) : undefined}
      accessible
      accessibilityRole={route ? 'button' : undefined}
      accessibilityLabel={t('common.labelled', { label, value: said })}
      style={({ pressed }) => ({ ...HALF_OF_LINE, opacity: pressed && route ? 0.7 : 1 })}
    >
      {/* Without a figure, its line stays empty and the note says why: the cards keep one height. */}
      <KpiCard label={label} value={value ?? ''} variant={variant} icon={icon} sub={note} />
    </Pressable>
  );
}
