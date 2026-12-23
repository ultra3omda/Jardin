'use client';

import { Users } from 'lucide-react';
import { useState } from 'react';

import { DirectionOnly } from '@/components/students/direction-only';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClasses } from '@/lib/api/classes';

import { PromotionHistory } from './_components/promotion-history';
import { PromotionWizard } from './_components/promotion-wizard';

export function ClassPromotionClient() {
  return (
    <DirectionOnly refusal="le passage de classe est réservé à la direction de l’établissement.">
      <Promotions />
    </DirectionOnly>
  );
}

function Promotions() {
  const { data: classes, isError, refetch } = useClasses();
  // Taking a promotion back moves the pupils: the wizard starts again from where they are now.
  const [undoneCount, setUndoneCount] = useState(0);

  if (isError) return <ErrorRetry message="Impossible de charger les classes." onRetry={refetch} />;
  if (!classes) return <TableSkeleton rows={3} cols={2} />;
  if (classes.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title="Aucune classe"
        description="Créez vos classes avant de lancer un passage."
        action={{ label: 'Gérer les classes', href: '/classes' }}
      />
    );
  }
  return (
    <div className="space-y-10">
      <PromotionWizard key={undoneCount} classes={classes} />
      <PromotionHistory onUndone={() => setUndoneCount((count) => count + 1)} />
    </div>
  );
}
