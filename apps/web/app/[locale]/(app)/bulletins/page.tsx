'use client';

import { schoolYearOf } from '@ecole-saas/shared';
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
import { useGradedClasses } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolToday } from '@/lib/grades/school-terms';
import { useLastKnown } from '@/lib/grades/use-last-known';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { CardsPanel } from './cards-panel';
import { ChildrenCards } from './children-cards';

export default function BulletinsPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <ChildrenCards /> : <SchoolCards />;
}

/** The class and the term whose report cards are shown, among those that can be. */
function useChosenCards() {
  const [chosen, setChosen] = useState<{ classId?: string; periodId?: string }>({});
  const classList = useGradedClasses();
  const classes = classList.data?.items ?? [];
  const thisYear = schoolYearOf(useSchoolToday());
  const ofThisYear = classes.filter(({ schoolYear }) => schoolYear === thisYear);
  const classId = chosen.classId ?? (ofThisYear.length === 1 ? ofThisYear[0].id : undefined);
  const cards = useClassCards(classId, chosen.periodId);
  // The list of terms stays in place while the cards of another one are read.
  const known = useLastKnown(cards.data);
  const yearOf = (id?: string) => classes.find((schoolClass) => schoolClass.id === id)?.schoolYear;
  return {
    classList,
    classes,
    classId,
    cards,
    terms: known && known.schoolYear === yearOf(classId) ? known.periods : [],
    periodId: chosen.periodId ?? cards.data?.period?.id,
    chooseClass: (next: string) =>
      setChosen({
        classId: next || undefined,
        // The same term, unless the other class is of another year.
        periodId: yearOf(next) === yearOf(classId) ? chosen.periodId : undefined,
      }),
    chooseTerm: (periodId: string) => setChosen({ classId, periodId }),
  };
}

/** The report cards of one class, for one term. */
function SchoolCards() {
  const t = useTranslations('reportCards');
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  const { classList, classes, classId, cards, terms, periodId, chooseClass, chooseTerm } =
    useChosenCards();

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      <div className="grid gap-3 sm:max-w-xl sm:grid-cols-2">
        <FormField label={tField('class')}>
          <SelectBox value={classId ?? ''} onChange={(e) => chooseClass(e.target.value)}>
            <option value="">{tClasses('choose')}</option>
            <OptionsByYear items={classes} />
          </SelectBox>
        </FormField>
        <FormField label={tField('term')}>
          <SelectBox
            disabled={!classId}
            value={periodId ?? ''}
            onChange={(e) => chooseTerm(e.target.value)}
          >
            <OptionsByYear items={terms} />
          </SelectBox>
        </FormField>
      </div>
      {cards.data ? (
        <CardsPanel key={`${classId} ${cards.data.period?.id}`} cards={cards.data} />
      ) : cards.isError || classList.isError ? (
        <ErrorRetry
          message={t('notLoaded')}
          onRetry={cards.isError ? cards.refetch : classList.refetch}
        />
      ) : cards.isLoading || classList.isLoading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : (
        <EmptyState
          icon={<FileText className="h-8 w-8" aria-hidden="true" />}
          title={tClasses('choose')}
          description={t('chooseHint')}
        />
      )}
    </div>
  );
}
