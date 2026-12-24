'use client';

import { FileText } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { cardPath, useChildrenCards, useDownloadPdf, type ChildCards } from '@/lib/api/bulletins';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useDayOf } from '@/lib/grades/school-terms';

/** For a parent: the report cards the school has issued, for each child or for this one. */
export function ChildrenCards({ studentId }: { studentId?: string }): JSX.Element {
  const { data, isError, refetch } = useChildrenCards();
  const children = data?.filter((child) => !studentId || child.studentId === studentId);

  return (
    <div className="space-y-6">
      <PageHeader title="Bulletins" description="Les bulletins de vos enfants, à télécharger." />
      {children ? (
        children.length > 0 ? (
          children.map((child) => <ChildSection key={child.studentId} child={child} />)
        ) : (
          <EmptyState
            icon={<FileText className="h-8 w-8" aria-hidden="true" />}
            title="Aucun enfant rattaché à votre compte"
            description="L'établissement peut rattacher votre enfant à votre compte."
          />
        )
      ) : isError ? (
        <ErrorRetry message="Impossible de charger les bulletins." onRetry={refetch} />
      ) : (
        <TableSkeleton rows={2} cols={2} />
      )}
    </div>
  );
}

function ChildSection({ child }: { child: ChildCards }): JSX.Element {
  const download = useDownloadPdf();
  const errorMessage = useErrorMessage();
  const titleId = `cards-${child.studentId}`;

  return (
    <section aria-labelledby={titleId} className="rounded-xl border bg-white p-5 shadow-sm">
      <h2 id={titleId} className="font-semibold text-navy-900">
        {child.studentName}
      </h2>
      <p className="text-sm text-muted-foreground">{child.className}</p>
      {child.bulletins.length === 0 && (
        <p className="mt-3 text-sm text-ink-700">
          Pas encore disponible. Un bulletin apparaît ici dès que l&apos;établissement l&apos;a
          généré.
        </p>
      )}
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
  const dayOf = useDayOf();
  const termName = `${card.gradePeriodName} ${card.schoolYear}`;

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>
        <span className="block font-medium text-ink-900">{termName}</span>
        <span className="text-muted-foreground">Généré le {dayOf(card.generatedAt)}</span>
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={download.isPending}
        aria-label={`Télécharger le bulletin de ${child.studentName}, ${termName}`}
        onClick={() =>
          download.mutate({
            path: cardPath(child.studentId, card.gradePeriodId),
            name: `Bulletin ${child.studentName} - ${termName}`,
          })
        }
      >
        Télécharger
      </Button>
    </li>
  );
}
