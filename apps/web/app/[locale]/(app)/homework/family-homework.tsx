'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { LongText } from '@/components/ui/long-text';
import { StatusChip } from '@/components/ui/status-chip';
import { useSchoolTimeZone } from '@/lib/api/classroom';
import { lineOfChild, useFamilyHomework, type ChildHomework } from '@/lib/api/homework';
import { useFormats } from '@/lib/i18n/use-formats';
import { AttachmentLink } from './attachment-link';
import { inDueGroups } from './due-groups';

/** Read-only view for parents: what each of their children has to do. */
export function FamilyHomework() {
  const t = useTranslations('homework');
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
      emptyIllustration="aucun-devoir"
      emptyTitle={t('none')}
      emptyDescription={t('noneForParents')}
      skeletonCols={3}
    >
      <div className="space-y-8">
        {inDueGroups(items, today).map(([group, ofGroup]) => (
          <section key={`${group}-${lineOfChild(ofGroup[0]!)}`} className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">{t(`groups.${group}`)}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {ofGroup.map((homework) => (
                <ChildHomeworkCard key={lineOfChild(homework)} homework={homework} today={today} />
              ))}
            </div>
          </section>
        ))}
        {list.hasNextPage && <EarlierHomework list={list} shown={items.length} total={total} />}
      </div>
    </ResourceListPage>
  );
}

interface EarlierHomeworkProps {
  list: ReturnType<typeof useFamilyHomework>;
  shown: number;
  total: number;
}

/** Asks for the homework given before those on screen, and says when they do not come. */
function EarlierHomework({ list, shown, total }: EarlierHomeworkProps) {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  return (
    <div className="flex flex-col items-center gap-2 text-sm">
      <p className="tabular-nums text-muted-foreground">{tCommon('shownOf', { shown, total })}</p>
      {list.isFetchNextPageError && (
        <p role="alert" className="text-negative">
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
  );
}

/**
 * Many teachers do not record what is handed in: once the day has passed, nothing
 * tells whether the child did the work, and « À rendre » would worry for nothing.
 */
function Standing({ homework, today }: { homework: ChildHomework; today: string }) {
  const t = useTranslations('homework');
  const { status, recorded, dueDate } = homework;
  if (!recorded && dueDate.slice(0, today.length) < today) {
    return <StatusChip role="neutral">{t('duePassed')}</StatusChip>;
  }
  return (
    <StatusChip domain="submission" value={status}>
      {t(`status.${status}`)}
    </StatusChip>
  );
}

function ChildHomeworkCard({ homework, today }: { homework: ChildHomework; today: string }) {
  const t = useTranslations('homework');
  const { list, longDay } = useFormats();
  const { title, studentName, className, subjectName, instructions, dueDate } = homework;
  return (
    <Surface asChild padding="sm">
      <article aria-label={title} className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 break-words text-base font-semibold leading-6 text-foreground">
            {title}
          </h3>
          <Standing homework={homework} today={today} />
        </div>
        <p className="text-sm text-muted-foreground">
          {list([studentName, className, subjectName ?? ''].filter(Boolean))}
        </p>
        <LongText text={instructions} about={title} className="text-sm text-foreground" />
        <p className="text-sm font-medium text-foreground">{t('due', { day: longDay(dueDate) })}</p>
        <AttachmentLink address={homework.attachmentUrl} />
      </article>
    </Surface>
  );
}
