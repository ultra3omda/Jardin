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

const NEW = 'new';
const LIST_KEY = [ANNOUNCEMENTS] as const;

export function AnnouncementsClient(): JSX.Element {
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
        title="Annonces"
        description={
          canWrite
            ? "Publiez et consultez les annonces de l'établissement."
            : "Ce que l'établissement vous annonce."
        }
        actions={
          canWrite && (
            <Button type="button" variant="accent" onClick={() => setEdited(NEW)}>
              + Nouvelle annonce
            </Button>
          )
        }
      />

      <Announcements
        list={list}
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
          title={`Supprimer « ${toDelete.title} » ?`}
          description="Plus personne ne pourra la lire. Cette action est irréversible."
          confirmLabel="Supprimer l'annonce"
          destructive
          action={(token) => deleteAnnouncement(token, toDelete.id)}
          refresh={LIST_KEY}
          done="Annonce supprimée."
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}

interface ListProps {
  list: ReturnType<typeof usePagedList<Announcement>>;
  actionsOf: (
    announcement: Announcement,
  ) => { onEdit: () => void; onDelete: () => void } | undefined;
}

function Announcements({ list, actionsOf }: ListProps): JSX.Element {
  const t = useTranslations('announcements');
  if (list.isLoading) {
    return (
      <div
        role="status"
        aria-label="Chargement des annonces"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-44 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (list.isError) {
    return <ErrorRetry message="Impossible de charger les annonces." onRetry={list.refetch} />;
  }
  if (list.total === 0) {
    return (
      <EmptyState
        icon={<Megaphone className="h-8 w-8" />}
        title="Aucune annonce"
        description="Les annonces de l'établissement apparaîtront ici."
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
