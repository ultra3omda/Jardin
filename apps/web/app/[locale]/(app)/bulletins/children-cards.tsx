'use client';

import { whose } from '@ecole-saas/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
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
    <section aria-labelledby={titleId} className="rounded-xl border bg-white p-5 shadow-sm">
      <h2 id={titleId} className="font-semibold text-navy-900">
        {child.studentName}
      </h2>
      <p className="text-sm text-muted-foreground">{child.className}</p>
      {child.bulletins.length === 0 && <p className="mt-3 text-sm text-ink-700">{t('none')}</p>}
      <ul className="mt-2 divide-y divide-slate-100">
        {child.bulletins.map((card) => (
          <CardLine key={card.gradePeriodId} child={child} card={card} download={download} />
        ))}
      </ul>
      {download.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {errorMessage(download.error)}
        </p>
      )}
    </section>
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

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>
        <span className="block font-medium text-ink-900">{term}</span>
        <span className="text-muted-foreground">
          {t('issuedOn', { day: dayOf(card.generatedAt) })}
        </span>
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={download.isPending}
        aria-label={t('downloadTermOf', { ...whose(name), term })}
        onClick={() =>
          download.mutate({
            path: cardPath(child.studentId, card.gradePeriodId),
            name: t('fileOf', { name, term }),
          })
        }
      >
        {t('download')}
      </Button>
    </li>
  );
}
