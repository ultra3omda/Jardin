'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { ClassSelect } from '@/components/attendance/class-select';
import { FilterSelect } from '@/components/crud/filter-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClassChoices } from '@/lib/api/classroom';
import {
  listObservations,
  OBSERVATIONS_KEY,
  type Observation,
  type ObservationCategory,
  type ObservationFilters,
} from '@/lib/api/observations';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { OBSERVATION_CATEGORIES } from '@/lib/validation/observations.schemas';
import { CreateObservationModal } from './create-observation-modal';
import { EditObservationModal } from './edit-observation-modal';
import { ObservationCard } from './observation-card';
import { ObservationRemoval, ObservationSharing } from './observation-question';

const PAGE_SIZE = 20;

type Choice = Required<Pick<ObservationFilters, 'classId' | 'category'>>;
const EVERYTHING: Choice = { classId: '', category: '' };

type ObservationAction = 'share' | 'edit' | 'delete';

/** What the staff reads about the pupils; the direction and the teachers write it. */
export function ObservationsClient() {
  const t = useSchoolTexts('observations');
  const tCommon = useTranslations('common');
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const [choice, setChoice] = useState(EVERYTHING);
  const [page, setPage] = useState(1);
  const [isCreating, setCreating] = useState(false);
  const { data, isLoading, refetch } = useResource(
    [...OBSERVATIONS_KEY, 'staff', choice, page],
    (token) => listObservations(token, { ...choice, page, pageSize: PAGE_SIZE }),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={canWrite && <Button onClick={() => setCreating(true)}>{t('new')}</Button>}
      />
      <ObservationsFilter
        choice={choice}
        onChoose={(change) => {
          setChoice({ ...choice, ...change });
          setPage(1);
        }}
      />
      {isLoading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : !data ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : data.total === 0 ? (
        <EmptyState
          icon={<Eye className="h-8 w-8" aria-hidden="true" />}
          title={t('none')}
          description={
            choice.classId || choice.category ? tCommon('nothingMatches') : t('noneForStaff')
          }
        />
      ) : (
        <>
          <ObservationList observations={data.items} />
          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            counted={t('count', { count: data.total })}
            onPage={setPage}
          />
        </>
      )}
      {isCreating && <CreateObservationModal onClose={() => setCreating(false)} />}
    </div>
  );
}

function ObservationsFilter({
  choice,
  onChoose,
}: {
  choice: Choice;
  onChoose: (change: Partial<Choice>) => void;
}) {
  const t = useTranslations('observations');
  const tField = useSchoolTexts('fields');
  const tStudents = useSchoolTexts('students');
  const id = useId();
  const { groups } = useClassChoices();
  const categories = Object.fromEntries(
    OBSERVATION_CATEGORIES.map((category) => [category, t(`categories.${category}`)]),
  ) as Record<ObservationCategory, string>;
  return (
    <div className="flex flex-wrap gap-3">
      <div>
        <label htmlFor={id} className="sr-only">
          {tField('class')}
        </label>
        <ClassSelect
          id={id}
          className={`${SELECT_CLASS} w-auto`}
          groups={groups}
          noClass={tStudents('allClasses')}
          value={choice.classId}
          onChange={(classId) => onChoose({ classId })}
        />
      </div>
      <FilterSelect
        label={tField('category')}
        value={choice.category}
        all={tField('allCategories')}
        options={categories}
        onChange={(category) => onChoose({ category })}
      />
    </div>
  );
}

function ObservationList({ observations }: { observations: Observation[] }) {
  const [opened, setOpened] = useState<{
    action: ObservationAction;
    observation: Observation;
  } | null>(null);
  const close = () => setOpened(null);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {observations.map((observation) => (
          <ObservationCard key={observation.id} observation={observation}>
            <StaffFooter
              observation={observation}
              onOpen={(action) => setOpened({ action, observation })}
            />
          </ObservationCard>
        ))}
      </div>
      {opened?.action === 'share' && (
        <ObservationSharing observation={opened.observation} onDone={close} onCancel={close} />
      )}
      {opened?.action === 'edit' && (
        <EditObservationModal observation={opened.observation} onClose={close} />
      )}
      {opened?.action === 'delete' && (
        <ObservationRemoval observation={opened.observation} onDone={close} onCancel={close} />
      )}
    </>
  );
}

function StaffFooter({
  observation: { title, visibleToParent, canChange },
  onOpen,
}: {
  observation: Observation;
  onOpen: (action: ObservationAction) => void;
}) {
  const t = useTranslations('observations');
  const tCommon = useTranslations('common');
  const Audience = visibleToParent ? Eye : EyeOff;
  const actions: { action: ObservationAction; label: string }[] = [
    { action: 'share', label: t(visibleToParent ? 'hide' : 'share') },
    { action: 'edit', label: tCommon('edit') },
    { action: 'delete', label: tCommon('delete') },
  ];
  return (
    <>
      <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Audience className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t(visibleToParent ? 'visible' : 'staffOnly')}
      </p>
      {canChange && (
        <div className="flex flex-wrap gap-2">
          {actions.map(({ action, label }) => (
            <Button
              key={action}
              variant="outline"
              size="sm"
              aria-label={tCommon('labelled', { label, value: title })}
              onClick={() => onOpen(action)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
