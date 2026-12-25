'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { LongText } from '@/components/ui/long-text';
import { useSchoolTimeZone } from '@/lib/api/classroom';
import {
  lineOfChild,
  SUBMISSION_STATUS_BADGE,
  useFamilyHomework,
  type ChildHomework,
} from '@/lib/api/homework';
import { useFormats } from '@/lib/i18n/use-formats';
import { AttachmentLink } from './attachment-link';

/** Read-only view for parents: what each of their children has to do. */
export function FamilyHomework() {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  const today = isoDateIn(useSchoolTimeZone());
  const list = useFamilyHomework();
  const { items = [], total = 0 } = list.data ?? {};

  return (
    <ResourceListPage
      title={t('title')}
      description={t('familyIntro')}
      isLoading={list.isPending}
      isError={list.isError && !list.data}
      isEmpty={items.length === 0}
      onRetry={() => void list.refetch()}
      errorMessage={t('notLoaded')}
      emptyIcon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      emptyTitle={t('none')}
      emptyDescription={t('noneForParents')}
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
              {tCommon('shownOf', { shown: items.length, total })}
            </p>
            {list.isFetchNextPageError && (
              <p role="alert" className="text-destructive">
                {t('moreNotLoaded')}
              </p>
            )}
            <Button
              variant="outline"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {t('earlier')}
            </Button>
          </div>
        )}
      </div>
    </ResourceListPage>
  );
}

const UNKNOWN = { text: 'duePassed', color: 'bg-slate-100 text-slate-700' } as const;

/**
 * Many teachers do not record what is handed in: once the day has passed, nothing
 * tells whether the child did the work, and « À rendre » would worry for nothing.
 */
function statusOf({ status, recorded, dueDate }: ChildHomework, today: string) {
  if (!recorded && dueDate.slice(0, 10) < today) return UNKNOWN;
  return { text: `status.${status}`, color: SUBMISSION_STATUS_BADGE[status] } as const;
}

function ChildHomeworkCard({ homework, today }: { homework: ChildHomework; today: string }) {
  const t = useTranslations('homework');
  const { list, longDay } = useFormats();
  const { title, studentName, className, subjectName, instructions, dueDate } = homework;
  const { text, color } = statusOf(homework, today);
  return (
    <article aria-label={title} className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words font-semibold text-navy-900">{title}</h2>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>
          {t(text)}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {list([studentName, className, subjectName ?? ''].filter(Boolean))}
      </p>
      <LongText text={instructions} about={title} className="text-sm" />
      <p className="text-sm font-medium text-navy-900">{t('due', { day: longDay(dueDate) })}</p>
      <AttachmentLink address={homework.attachmentUrl} />
    </article>
  );
}
