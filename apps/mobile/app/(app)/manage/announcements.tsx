import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { SPOTS } from '@/lib/illustrations';

/** What is open over the list. */
type Task =
  | { kind: 'write'; announcement: Announcement | null }
  | { kind: 'remove'; announcement: Announcement };

/** Everything the school announces, for those who publish it. */
export default function ManageAnnouncementsScreen() {
  const { t } = useTranslation();
  const list = useAnnouncements();
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={(count) => t('announcements.count', { count })}
        empty={{
          picture: SPOTS['aucune-annonce'],
          title: t('announcements.none'),
          description: t('announcements.publishFirst'),
        }}
        loadError={t('announcements.notLoaded')}
        renderItem={(announcement) => (
          <AnnouncementCard announcement={announcement} showAudience>
            <CardActions
              of={t('common.quoted', { text: announcement.title })}
              onEdit={() => setTask({ kind: 'write', announcement })}
              onRemove={() => setTask({ kind: 'remove', announcement })}
            />
          </AnnouncementCard>
        )}
      />

      <Fab
        label={t('announcements.new')}
        extended
        onPress={() => setTask({ kind: 'write', announcement: null })}
      />

      {task?.kind === 'write' ? (
        <AnnouncementSheet announcement={task.announcement} onClose={close} />
      ) : null}
      {task?.kind === 'remove' ? (
        <DeleteDialog
          title={t('common.deleteQuestion', {
            name: t('common.quoted', { text: task.announcement.title }),
          })}
          consequence={t('announcements.removeText')}
          remove={() => deleteAnnouncement(task.announcement.id)}
          refresh={[ANNOUNCEMENTS_KEY]}
          onClose={close}
        />
      ) : null}
    </View>
  );
}
