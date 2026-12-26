'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import {
  ANNOUNCEMENTS,
  deleteAnnouncement,
  listAnnouncements,
  type Announcement,
} from '@/lib/api/announcements';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';

import { AnnouncementCard } from './announcement-card';
import { AnnouncementFormModal } from './announcement-form-modal';
import { ParentsNotReached } from './not-reached';

const NEW = 'new';
const LIST_KEY = [ANNOUNCEMENTS] as const;
/** A list on the paper: a hairline around it, another between two of its lines. */
const LIST_CLASS = 'divide-y divide-hairline rounded-lg border border-hairline bg-card';
const SKELETON_LINES = [0, 1, 2];

export function AnnouncementsClient(): JSX.Element {
  const t = useTranslations('announcements');
  const tCommon = useTranslations('common');
  const user = useAuthStore((s) => s.user);
  const list = usePagedList(LIST_KEY, listAnnouncements);
  const [edited, setEdited] = useState<Announcement | typeof NEW | null>(null);
  const [toDelete, setToDelete] = useState<Announcement | null>(null);
  const canWrite = !!user && user.role !== 'PARENT';
  const canChange = ({ authorId }: Announcement): boolean =>
    user?.role === 'SCHOOL_ADMIN' || (canWrite && authorId === user.id);
  const write = (): void => setEdited(NEW);
  // One filled button on the page: in an empty list, it is the one that fills it.
  const isEmpty = !list.isLoading && !list.isError && list.total === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t(canWrite ? 'intro' : 'familyIntro')}
        actions={
          canWrite && (
            <Button type="button" variant={isEmpty ? 'outline' : 'default'} onClick={write}>
              {t('new')}
            </Button>
          )
        }
      />

      {user?.role === 'SCHOOL_ADMIN' && <ParentsNotReached />}

      <Announcements
        list={list}
        whenEmpty={t(canWrite ? 'publishFirst' : 'noneForReaders')}
        onWrite={canWrite ? write : undefined}
        actionsOf={(announcement) =>
          canChange(announcement)
            ? { onEdit: () => setEdited(announcement), onDelete: () => setToDelete(announcement) }
            : undefined
        }
      />

      {edited && (
        <AnnouncementFormModal
          announcement={edited === NEW ? undefined : edited}
          onClose={() => setEdited(null)}
        />
      )}
      {toDelete && (
        <ConfirmAction
          title={tCommon('deleteNamed', { name: toDelete.title })}
          description={t('removeText')}
          confirmLabel={t('remove')}
          destructive
          action={(token) => deleteAnnouncement(token, toDelete.id)}
          refresh={LIST_KEY}
          done={t('removed')}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}

interface ListProps {
  list: ReturnType<typeof usePagedList<Announcement>>;
  whenEmpty: string;
  /** For those who publish: what the empty list offers to do. */
  onWrite?: () => void;
  actionsOf: (
    announcement: Announcement,
  ) => { onEdit: () => void; onDelete: () => void } | undefined;
}

function Announcements({ list, whenEmpty, onWrite, actionsOf }: ListProps): JSX.Element {
  const t = useTranslations('announcements');
  if (list.isLoading) return <Loading />;
  if (list.isError) return <ErrorRetry message={t('notLoaded')} onRetry={list.refetch} />;
  if (list.total === 0) {
    return (
      <EmptyState
        illustration="aucune-annonce"
        title={t('none')}
        description={whenEmpty}
        action={onWrite && { label: t('write'), onClick: onWrite }}
      />
    );
  }
  return (
    <>
      <div aria-busy={list.isStale} className={LIST_CLASS}>
        {list.items.map((announcement) => (
          <AnnouncementCard
            key={announcement.id}
            announcement={announcement}
            {...actionsOf(announcement)}
          />
        ))}
      </div>
      <ListPagination {...list} counted={t('count', { count: list.total })} />
    </>
  );
}

/** Lines to the shape of those that come; none for an answer that comes at once. */
function Loading(): JSX.Element {
  const t = useTranslations('announcements');
  const isShown = useDelayedFlag(true);
  return (
    <div role="status" aria-busy="true" aria-label={t('loading')}>
      {isShown && (
        <div className={LIST_CLASS}>
          {SKELETON_LINES.map((line) => (
            <div key={line} className="flex gap-4 p-4 sm:p-5">
              <Skeleton className="h-10 w-10 flex-none rounded-md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
