'use client';

import { Users } from 'lucide-react';
import { useState } from 'react';

import { DirectionOnly } from '@/components/students/direction-only';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClasses } from '@/lib/api/classes';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { PromotionHistory } from './_components/promotion-history';
import { PromotionWizard } from './_components/promotion-wizard';

export function ClassPromotionClient() {
  const t = useSchoolTexts('promotion');
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      <DirectionOnly refusal={t('directionOnly')}>
        <Promotions />
      </DirectionOnly>
    </div>
  );
}

function Promotions() {
  const t = useSchoolTexts('promotion');
  const tClasses = useSchoolTexts('classes');
  const { data: classes, isError, refetch } = useClasses();
  // Taking a promotion back moves the pupils: the wizard starts again from where they are now.
  const [undoneCount, setUndoneCount] = useState(0);

  if (isError) return <ErrorRetry message={tClasses('notLoaded')} onRetry={refetch} />;
  if (!classes) return <TableSkeleton rows={3} cols={2} />;
  if (classes.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title={tClasses('none')}
        description={t('createFirst')}
        action={{ label: t('manageClasses'), href: '/classes' }}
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
