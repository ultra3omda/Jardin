'use client';

import { ReceiptText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { FEE_ASSIGNMENTS_KEY, listFeeAssignments, type FeeAssignment } from '@/lib/api/fees';
import { usePagedList, type PagedList } from '@/lib/hooks/use-paged-list';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

import { EVERY_FEE, FeeFilters, type FeeFilter } from '../_components/fee-filters';
import { FeePage } from '../_components/fee-page';
import { FeeAssignmentRows } from './fee-assignment-rows';
import { FeeWindow, type Correction } from './fee-window';
import { LeftToInvoice, type TakenBackFrom } from './left-to-invoice';

const ASSIGN_A_FEE = '/frais/affectation/new';
/** The longest text the API searches for. */
const LONGEST_SEARCH = 100;

interface Filter extends FeeFilter {
  takenBack: boolean;
}
const IN_FORCE: Filter = { ...EVERY_FEE, takenBack: false };

/** G2 — What each pupil owes for each fee, and the way to correct it or to take it back. */
export function FeeAssignmentsClient() {
  const t = useSchoolTexts('fees');
  return (
    <FeePage
      title={t('owed.title')}
      intro={t('owed.intro')}
      action={
        <Button asChild>
          <Link href={ASSIGN_A_FEE}>{t('give.action')}</Link>
        </Button>
      }
    >
      <Assignments />
    </FeePage>
  );
}

function Assignments() {
  const [filter, setFilter] = useState(IN_FORCE);
  const list = usePagedList([...FEE_ASSIGNMENTS_KEY, filter], (token, request) =>
    listFeeAssignments(token, { ...request, ...filter }),
  );
  const narrow = (changes: Partial<Filter>) => {
    setFilter({ ...filter, ...changes });
    list.onPage(1);
  };
  const showAll = () => {
    list.onType('');
    narrow(IN_FORCE);
  };
  const isNarrowed = list.search !== '' || Object.values(filter).some(Boolean);
  const [asked, setAsked] = useState<Correction | null>(null);
  const { left, tellTakenBack, close } = useTakenBack();
  return (
    <div className="space-y-4">
      <Controls list={list} filter={filter} onChange={narrow} />
      {left.map((outcome) => (
        <LeftToInvoice
          key={outcome.assignmentId}
          outcome={outcome}
          onClose={() => close(outcome)}
        />
      ))}
      <Shown list={list} onAct={setAsked} onShowAll={isNarrowed ? showAll : undefined} />
      <FeeWindow
        asked={asked}
        assignments={list.items}
        onAsk={setAsked}
        onTakenBack={tellTakenBack}
      />
    </div>
  );
}

/**
 * What became of the invoices of each fee taken back: said in passing, or kept until it is closed
 * when something is left to do. The last one first.
 */
function useTakenBack() {
  const t = useSchoolTexts('fees');
  const toast = useToast();
  const [left, setLeft] = useState<TakenBackFrom[]>([]);
  const tellTakenBack = (outcome: TakenBackFrom) => {
    const { invoices: count, leftToInvoice } = outcome;
    if (leftToInvoice > 0) {
      setLeft((before) => [outcome, ...before]);
      return;
    }
    toast.success(count > 0 ? t('takeBack.doneWithInvoices', { count }) : t('takeBack.done'));
  };
  const close = (closed: TakenBackFrom) =>
    setLeft((before) => before.filter((each) => each !== closed));
  return { left, tellTakenBack, close };
}

interface ControlsProps {
  list: PagedList<FeeAssignment>;
  filter: Filter;
  onChange: (changes: Partial<Filter>) => void;
}

function Controls({ list, filter, onChange }: ControlsProps) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="search"
        aria-label={tField('searchStudent')}
        placeholder={tField('searchStudent')}
        maxLength={LONGEST_SEARCH}
        value={list.typed}
        onChange={(event) => list.onType(event.target.value)}
        className="sm:w-64"
      />
      <FeeFilters filter={filter} onChange={onChange} />
      <FilterSelect
        label={t('owed.shown')}
        value={filter.takenBack ? 'takenBack' : ''}
        all={t('owed.inForce')}
        options={{ takenBack: t('owed.takenBack') }}
        onChange={(shown) => onChange({ takenBack: shown === 'takenBack' })}
      />
    </div>
  );
}

interface ShownProps {
  list: PagedList<FeeAssignment>;
  onAct: (asked: Correction) => void;
  /** Left out when nothing is hidden. */
  onShowAll?: () => void;
}

function Shown({ list, onAct, onShowAll }: ShownProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  if (list.isLoading) return <TableSkeleton rows={6} cols={6} />;
  if (list.isError) return <ErrorRetry message={t('owed.notLoaded')} onRetry={list.refetch} />;
  if (list.total === 0) {
    const nothing = onShowAll
      ? {
          title: tCommon('nothingMatches'),
          action: { label: t('seeAll'), onClick: onShowAll },
        }
      : {
          title: t('owed.none'),
          description: t('owed.noneText'),
          action: { label: t('give.action'), href: ASSIGN_A_FEE },
        };
    return <EmptyState icon={<ReceiptText className="h-8 w-8" />} {...nothing} />;
  }
  return (
    <div className="space-y-4">
      {/* The rows of before stay readable while the new ones are on their way. */}
      <div aria-busy={list.isStale}>
        <FeeAssignmentRows assignments={list.items} onAct={onAct} />
      </div>
      <ListPagination {...list} counted={t('owed.count', { count: list.total })} />
    </div>
  );
}
