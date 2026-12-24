'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { BookOpen } from 'lucide-react';

import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { formatDay, useSchoolTimeZone } from '@/lib/api/classroom';
import {
  lineOfChild,
  SUBMISSION_STATUS_BADGE,
  SUBMISSION_STATUS_LABELS,
  useFamilyHomework,
  type ChildHomework,
} from '@/lib/api/homework';
import { AttachmentLink } from './attachment-link';

/** Read-only view for parents: what each of their children has to do. */
export function FamilyHomework() {
  const today = isoDateIn(useSchoolTimeZone());
  const list = useFamilyHomework();
  const { items = [], total = 0 } = list.data ?? {};

  return (
    <ResourceListPage
      title="Devoirs"
      description="Ce que vos enfants ont à faire, et pour quand."
      isLoading={list.isPending}
      isError={list.isError && !list.data}
      isEmpty={items.length === 0}
      onRetry={() => void list.refetch()}
      errorMessage="Impossible de charger les devoirs."
      emptyIcon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      emptyTitle="Aucun devoir"
      emptyDescription="Les devoirs de vos enfants apparaîtront ici."
      skeletonCols={3}
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((homework) => (
            <ChildHomeworkCard key={lineOfChild(homework)} homework={homework} today={today} />
          ))}
        </div>
        {list.hasNextPage && (
          <div className="flex flex-col items-center gap-2 text-sm">
            <p className="text-muted-foreground">
              {items.length} sur {total}
            </p>
            {list.isFetchNextPageError && (
              <p role="alert" className="text-destructive">
                La suite n&apos;a pas pu être chargée.
              </p>
            )}
            <Button
              variant="outline"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              Voir les devoirs précédents
            </Button>
          </div>
        )}
      </div>
    </ResourceListPage>
  );
}

const UNKNOWN = { label: 'Échéance passée', color: 'bg-slate-100 text-slate-700' };

/**
 * Many teachers do not record what is handed in: once the day has passed, nothing
 * tells whether the child did the work, and "À rendre" would worry for nothing.
 */
function statusOf({ status, recorded, dueDate }: ChildHomework, today: string) {
  if (!recorded && dueDate.slice(0, 10) < today) return UNKNOWN;
  return { label: SUBMISSION_STATUS_LABELS[status], color: SUBMISSION_STATUS_BADGE[status] };
}

function ChildHomeworkCard({ homework, today }: { homework: ChildHomework; today: string }) {
  const { title, studentName, className, subjectName, instructions, dueDate } = homework;
  const { label, color } = statusOf(homework, today);
  return (
    <article aria-label={title} className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words font-semibold text-navy-900">{title}</h2>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>
          {label}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {[studentName, className, subjectName].filter(Boolean).join(' · ')}
      </p>
      <p className="whitespace-pre-line break-words text-sm">{instructions}</p>
      <p className="text-sm font-medium text-navy-900">Pour le {formatDay(dueDate, 'full')}</p>
      <AttachmentLink address={homework.attachmentUrl} />
    </article>
  );
}
