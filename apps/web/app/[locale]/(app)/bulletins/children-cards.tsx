'use client';

import { whose } from '@ecole-saas/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { cardPath, useChildrenCards, useDownloadPdf, type ChildCards } from '@/lib/api/bulletins';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';

/** For a parent: the report cards the school has issued, for each child or for this one. */
export function ChildrenCards({ studentId }: { studentId?: string }): JSX.Element {
  const t = useTranslations('reportCards');
  const tChildren = useTranslations('children');
  const { data, isError, refetch } = useChildrenCards();
  const children = data?.filter((child) => !studentId || child.studentId === studentId);

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('familyIntro')} />
      {children ? (
        children.length > 0 ? (
          children.map((child) => <ChildSection key={child.studentId} child={child} />)
        ) : (
          <EmptyState
            icon={<FileText className="h-8 w-8" aria-hidden="true" />}
            title={tChildren('none')}
            description={tChildren('noneText')}
          />
        )
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <TableSkeleton rows={2} cols={2} />
      )}
    </div>
  );
}

function ChildSection({ child }: { child: ChildCards }): JSX.Element {
  const t = useTranslations('reportCards');
  const download = useDownloadPdf();
  const errorMessage = useErrorMessage();
  const titleId = `cards-${child.studentId}`;

  return (
    <Surface asChild>
      <section aria-labelledby={titleId}>
        <h2 id={titleId} className="text-base font-semibold leading-6 text-foreground">
          {child.studentName}
        </h2>
        <p className="text-sm text-muted-foreground">{child.className}</p>
        {child.bulletins.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">{t('none')}</p>
        )}
        <ul className="mt-2 divide-y divide-hairline">
          {child.bulletins.map((card) => (
            <CardLine key={card.gradePeriodId} child={child} card={card} download={download} />
          ))}
        </ul>
        {download.isError && (
          <p role="alert" className="mt-2 text-sm text-negative">
            {errorMessage(download.error)}
          </p>
        )}
      </section>
    </Surface>
  );
}

interface CardLineProps {
  child: ChildCards;
  card: ChildCards['bulletins'][number];
  download: ReturnType<typeof useDownloadPdf>;
}

function CardLine({ child, card, download }: CardLineProps): JSX.Element {
  const t = useTranslations('reportCards');
  const { dayOf } = useFormats();
  const term = `${card.gradePeriodName} ${card.schoolYear}`;
  const name = child.studentName;
  const path = cardPath(child.studentId, card.gradePeriodId);
  // The file being made: its button turns until it is saved.
  const isOnItsWay = download.isPending && download.variables.path === path;

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <span>
        <span className="block font-medium text-foreground">{term}</span>
        <span className="tabular-nums text-muted-foreground">
          {t('issuedOn', { day: dayOf(card.generatedAt) })}
        </span>
      </span>
      <Button
        variant="outline"
        size="sm"
        loading={isOnItsWay}
        disabled={download.isPending && !isOnItsWay}
        aria-label={t('downloadTermOf', { ...whose(name), term })}
        onClick={() => download.mutate({ path, name: t('fileOf', { name, term }) })}
      >
        {t('download')}
      </Button>
    </li>
  );
}
