'use client';

import { whose } from '@ecole-saas/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClassCards } from '@/lib/api/bulletins';
import { getStudent } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { pupilName } from '@/lib/grades/pupil-name';
import { useLastKnown } from '@/lib/grades/use-last-known';
import { useResource } from '@/lib/hooks/use-resource';

import { CardsPanel } from '../../../bulletins/cards-panel';
import { ChildrenCards } from '../../../bulletins/children-cards';

interface BulletinClientProps {
  studentId: string;
}

/** The report card of one pupil: for the school to issue, or for a parent to read. */
export function BulletinClient({ studentId }: BulletinClientProps): JSX.Element {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <ChildrenCards studentId={studentId} /> : <PupilCards studentId={studentId} />;
}

function PupilCards({ studentId }: BulletinClientProps): JSX.Element {
  const t = useTranslations('reportCards');
  const tClasses = useTranslations('classes');
  const tField = useTranslations('fields');
  const [periodId, setPeriodId] = useState<string>();
  const pupil = useResource(['student', studentId], (token) => getStudent(token, studentId));
  const cards = useClassCards(pupil.data?.classId ?? undefined, periodId);
  // The list of terms stays in place while another term is read.
  const known = useLastKnown(cards.data);

  return (
    <div className="space-y-6">
      <PageHeader
        title={pupil.data ? t('of', whose(pupilName(pupil.data))) : t('card')}
        description={known && tClasses('inYear', { name: known.className, year: known.schoolYear })}
      />
      {known?.period && (
        <div className="sm:max-w-xs">
          <FormField label={tField('term')}>
            <SelectBox
              value={periodId ?? known.period.id}
              onChange={(e) => setPeriodId(e.target.value)}
            >
              <OptionsByYear items={known.periods} />
            </SelectBox>
          </FormField>
        </div>
      )}
      {cards.data ? (
        <CardsPanel key={cards.data.period?.id} cards={cards.data} studentId={studentId} />
      ) : pupil.isError || cards.isError ? (
        <ErrorRetry
          message={t('oneNotLoaded')}
          onRetry={pupil.isError ? pupil.refetch : cards.refetch}
        />
      ) : pupil.data && !pupil.data.classId ? (
        <EmptyState
          icon={<FileText className="h-8 w-8" aria-hidden="true" />}
          title={t('withoutClass')}
          description={t('withoutClassHint')}
        />
      ) : (
        <TableSkeleton rows={1} cols={4} />
      )}
    </div>
  );
}
