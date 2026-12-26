import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormField, FormSheet, Picker, haptic, useToast } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { SheetFooter } from '@/components/ui/sheet-footer';
import {
  ANNOUNCEMENTS_KEY,
  ANNOUNCEMENT_AUDIENCES,
  createAnnouncement,
  isPlanned,
  updateAnnouncement,
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementInput,
} from '@/lib/api/announcements';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';

/** The same limits as the API. */
const MAX_TITLE_LENGTH = 200;
const MAX_BODY_LENGTH = 10_000;

interface AnnouncementSheetProps {
  /** The one to correct; `null` for a new one. */
  announcement: Announcement | null;
  onClose: () => void;
}

export function AnnouncementSheet({ announcement, onClose }: AnnouncementSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(announcement?.title ?? '');
  const [body, setBody] = useState(announcement?.body ?? '');
  const [audience, setAudience] = useState<AnnouncementAudience>(announcement?.audience ?? 'ALL');
  const [isChecked, setChecked] = useState(false);
  const toast = useToast();

  const saving = useMutation({
    mutationFn: (input: AnnouncementInput) =>
      announcement ? updateAnnouncement(announcement.id, input) : createAnnouncement(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY });
      haptic('success');
      // The button said « Publier »: the list it goes back to says that it is done.
      if (!announcement) toast.show({ message: t('announcements.published'), role: 'positive' });
      onClose();
    },
  });

  const submit = () => {
    setChecked(true);
    const input = { title: title.trim(), body: body.trim(), audience };
    if (input.title && input.body) saving.mutate(input);
  };

  return (
    <FormSheet
      visible
      title={announcement ? t('announcements.editTitle') : t('announcements.new')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={announcement ? t('common.save') : t('announcements.publish')}
          onSubmit={submit}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      {announcement ? <WhoIsTold announcement={announcement} /> : null}
      <FormField
        label={t('fields.title')}
        required
        value={title}
        onChangeText={setTitle}
        maxLength={MAX_TITLE_LENGTH}
        error={isChecked && !title.trim() ? t('fields.needed.title') : undefined}
      />
      <FormField
        label={t('announcements.body')}
        required
        multiline
        value={body}
        onChangeText={setBody}
        maxLength={MAX_BODY_LENGTH}
        error={isChecked && !body.trim() ? t('fields.needed.text') : undefined}
      />
      <Picker
        label={t('announcements.readers')}
        value={audience}
        onChange={(value) => setAudience(value as AnnouncementAudience)}
        options={ANNOUNCEMENT_AUDIENCES.map((to) => ({
          value: to,
          label: t(`announcements.audiences.${to}`),
        }))}
      />
    </FormSheet>
  );
}

/** What a correction does, and does not do, for those the announcement is for. */
function WhoIsTold({ announcement }: { announcement: Announcement }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  return (
    <View style={{ marginBottom: 16 }}>
      <Notice
        tone="info"
        text={
          isPlanned(announcement)
            ? t('announcements.toBeTold', {
                moment: formatMoment(announcement.publishAt, timeZone),
              })
            : t('announcements.alreadyTold')
        }
      />
    </View>
  );
}
