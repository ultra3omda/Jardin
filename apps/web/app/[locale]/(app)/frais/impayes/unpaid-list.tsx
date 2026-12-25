'use client';

import { Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useUnpaid, type UnpaidFilter, type UnpaidInstalment } from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import type { NewsLine } from './news';
import { UnpaidChoice, type UnpaidAction } from './unpaid-choice';
import { InvoiceQuestion, RemindQuestion } from './unpaid-questions';

const QUESTIONS = { invoice: InvoiceQuestion, remind: RemindQuestion };
const NOTHING: ReadonlySet<string> = new Set();

interface Props {
  filter: UnpaidFilter;
  /** Left out when nothing is hidden. */
  onShowAll?: () => void;
  onNews: (news: NewsLine[]) => void;
}

/** The instalments that a filter keeps, and the question asked before something is sent. */
export function UnpaidList({ filter, onShowAll, onNews }: Props) {
  const t = useSchoolTexts('unpaid');
  const { data: unpaid, isLoading, refetch } = useUnpaid(filter);
  const [chosen, setChosen] = useState(NOTHING);
  const [asked, setAsked] = useState<{
    action: UnpaidAction;
    instalments: UnpaidInstalment[];
  } | null>(null);

  if (isLoading) return <TableSkeleton rows={6} cols={5} />;
  if (!unpaid) return <ErrorRetry message={t('notLoaded')} onRetry={refetch} />;
  const Question = asked && QUESTIONS[asked.action];
  return (
    <>
      {unpaid.length === 0 ? (
        <NothingOwed when={filter.when} onShowAll={onShowAll} />
      ) : (
        <UnpaidChoice
          unpaid={unpaid}
          canRemind={filter.when === 'late'}
          chosen={chosen}
          onChoose={setChosen}
          onAct={(action, instalments) => setAsked({ action, instalments })}
        />
      )}
      {/* Out of the list: it still has to say what happened when the list is empty after that. */}
      {Question && (
        <Question
          instalments={asked.instalments}
          onDone={(news) => {
            setAsked(null);
            setChosen(NOTHING);
            onNews(news);
          }}
          onClose={() => setAsked(null)}
        />
      )}
    </>
  );
}

function NothingOwed({ when, onShowAll }: Pick<UnpaidFilter, 'when'> & Pick<Props, 'onShowAll'>) {
  const t = useSchoolTexts('unpaid');
  const tFees = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const icon = <Wallet className="h-8 w-8" />;
  if (onShowAll) {
    const seeAll = { label: tFees('seeAll'), onClick: onShowAll };
    return <EmptyState icon={icon} title={tCommon('nothingMatches')} action={seeAll} />;
  }
  if (when === 'late') {
    return <EmptyState icon={icon} title={t('none')} description={t('noneLate')} />;
  }
  return (
    <EmptyState
      icon={icon}
      title={t('noneUpcoming')}
      description={t('noneUpcomingText')}
      action={{ label: tFees('give.action'), href: '/frais/affectation/new' }}
    />
  );
}
