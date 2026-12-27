import { View } from 'react-native';

import type { DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { figureCards } from '@/lib/dashboard/cards';
import { FigureCard } from './figure-card';

export const FIGURE_GRID = { flexDirection: 'row', flexWrap: 'wrap', gap: 16 } as const;

interface FigureGridProps {
  role: UserRole;
  school: TenantType;
  overview: DashboardOverview;
}

/** The figures of somebody, two on a line. */
export function FigureGrid({ role, school, overview }: FigureGridProps) {
  return (
    <View style={FIGURE_GRID}>
      {figureCards(role, school).map((card) => (
        <FigureCard key={card.figure} card={card} overview={overview} />
      ))}
    </View>
  );
}
