import { Pressable } from 'react-native';

import { KpiCard } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { FigureCard as Card } from '@/lib/dashboard/cards';
import { FIGURES } from '@/lib/dashboard/figures';
import { openScreen } from '@/lib/open-screen';

/** Two cards side by side. */
const HALF = { width: '47.5%', flexGrow: 1 } as const;

interface FigureCardProps {
  card: Card;
  overview: DashboardOverview;
  isNursery: boolean;
}

/** One figure, which opens the list that it counts. */
export function FigureCard({ card, overview, isNursery }: FigureCardProps) {
  const { label, variant, icon, route } = card;
  const { value, note } = FIGURES[card.figure](overview, isNursery);
  const said = [value, note].filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={route ? () => openScreen(route) : undefined}
      accessible
      accessibilityRole={route ? 'button' : undefined}
      accessibilityLabel={`${label} : ${said}`}
      style={({ pressed }) => ({ ...HALF, opacity: pressed && route ? 0.7 : 1 })}
    >
      {/* Without a figure, its line stays empty and the note says why: the cards keep one height. */}
      <KpiCard label={label} value={value ?? ''} variant={variant} icon={icon} sub={note} />
    </Pressable>
  );
}
