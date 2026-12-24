import { useState } from 'react';
import { View } from 'react-native';

import { Fab, colors } from '@klasso/ui-mobile';
import { AnnouncementCard } from '@/components/announcements/announcement-card';
import { AnnouncementSheet } from '@/components/announcements/announcement-sheet';
import { CardActions } from '@/components/ui/card-actions';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  ANNOUNCEMENTS_KEY,
  deleteAnnouncement,
  useAnnouncements,
  type Announcement,
} from '@/lib/api/announcements';

/** What is open over the list. */
type Task =
  | { kind: 'write'; announcement: Announcement | null }
  | { kind: 'remove'; announcement: Announcement };

/** Everything the school announces, for those who publish it. */
export default function ManageAnnouncementsScreen() {
  const list = useAnnouncements();
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={(count) => `${count} ${count > 1 ? 'annonces' : 'annonce'}`}
        empty={{
          icon: 'megaphone-outline',
          title: 'Aucune annonce',
          description: 'Publiez-en une avec le bouton +.',
        }}
        loadError="Impossible de charger les annonces."
        renderItem={(announcement) => (
          <AnnouncementCard announcement={announcement} showAudience>
            <CardActions
              of={`« ${announcement.title} »`}
              onEdit={() => setTask({ kind: 'write', announcement })}
              onRemove={() => setTask({ kind: 'remove', announcement })}
            />
          </AnnouncementCard>
        )}
      />

      <Fab
        label="Nouvelle annonce"
        extended
        onPress={() => setTask({ kind: 'write', announcement: null })}
      />

      {task?.kind === 'write' ? (
        <AnnouncementSheet announcement={task.announcement} onClose={close} />
      ) : null}
      {task?.kind === 'remove' ? (
        <DeleteDialog
          title={`Supprimer « ${task.announcement.title} » ?`}
          consequence="Plus personne ne pourra la lire. La suppression est définitive."
          remove={() => deleteAnnouncement(task.announcement.id)}
          refresh={[ANNOUNCEMENTS_KEY]}
          onClose={close}
        />
      ) : null}
    </View>
  );
}
