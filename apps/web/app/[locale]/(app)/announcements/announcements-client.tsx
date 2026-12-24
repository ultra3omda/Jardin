'use client';

import { Megaphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t(canWrite ? 'intro' : 'familyIntro')}
        actions={
          canWrite && (
            <Button type="button" variant="accent" onClick={() => setEdited(NEW)}>
              {t('new')}
            </Button>
          )
        }
      />

      {user?.role === 'SCHOOL_ADMIN' && <ParentsNotReached />}

      <Announcements
        list={list}
        whenEmpty={t(canWrite ? 'publishFirst' : 'noneForReaders')}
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
  actionsOf: (
    announcement: Announcement,
  ) => { onEdit: () => void; onDelete: () => void } | undefined;
}

function Announcements({ list, whenEmpty, actionsOf }: ListProps): JSX.Element {
  const t = useTranslations('announcements');
  if (list.isLoading) {
    return (
      <div
        role="status"
        aria-label={t('loading')}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-44 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (list.isError) return <ErrorRetry message={t('notLoaded')} onRetry={list.refetch} />;
  if (list.total === 0) {
    return (
      <EmptyState
        icon={<Megaphone className="h-8 w-8" />}
        title={t('none')}
        description={whenEmpty}
      />
    );
  }
  return (
    <>
      {/* Each card keeps its own height: one opened to be read does not stretch its neighbours. */}
      <div
        aria-busy={list.isStale}
        className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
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
