'use client';

import { useTranslations } from 'next-intl';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  ANNOUNCEMENT_AUDIENCES,
  isPlanned,
  useSaveAnnouncement,
  type Announcement,
  type AnnouncementInput,
} from '@/lib/api/announcements';
import { useCircularAttachmentUploadUrl } from '@/lib/api/calendar';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import {
  announcementSchema,
  type AnnouncementValues,
} from '@/lib/validation/announcements.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { DocumentField } from './document-field';

interface Props {
  /** The one to correct; a new one without it. */
  announcement?: Announcement;
  onClose: () => void;
}

function useAnnouncementForm({ announcement, onClose }: Props) {
  const t = useTranslations('announcements');
  const clock = useSchoolClock();
  const toast = useToast();
  const save = useSaveAnnouncement(announcement?.id);
  const isPublished = !!announcement && !isPlanned(announcement);
  const form = useForm<AnnouncementValues>({
    resolver: useSchemaResolver(announcementSchema),
    defaultValues: {
      title: announcement?.title ?? '',
      body: announcement?.body ?? '',
      audience: announcement?.audience ?? 'ALL',
      kind: announcement?.kind ?? 'NEWS',
      attachmentUrl: announcement?.attachmentUrl ?? '',
      publishAt: announcement && !isPublished ? clock.toField(announcement.publishAt) : '',
    },
  });

  const submit = form.handleSubmit((values) => {
    if (values.publishAt && values.publishAt < clock.toField(new Date().toISOString())) {
      form.setError('publishAt', { message: t('datePast') }, { shouldFocus: true });
      return;
    }
    const done = announcement ? 'saved' : values.publishAt ? 'scheduled' : 'published';
    save.mutate(toInput(values, clock, announcement), {
      onSuccess: () => {
        toast.success(t(done));
        onClose();
      },
    });
  });
  return { form, submit, save, isPublished };
}

/** What to send. The date of a published announcement stays as it is. */
function toInput(
  { publishAt, attachmentUrl, ...text }: AnnouncementValues,
  clock: SchoolClock,
  before?: Announcement,
): AnnouncementInput {
  const input = { ...text, attachmentUrl: text.kind === 'CIRCULAIRE' ? attachmentUrl : null };
  if (publishAt) return { ...input, publishAt: clock.toInstant(publishAt, before?.publishAt) };
  return before && isPlanned(before) ? { ...input, publishAt: new Date().toISOString() } : input;
}

/** Writes or corrects an announcement. Mounted only while it is open. */
export function AnnouncementFormModal(props: Props): JSX.Element {
  const { announcement, onClose } = props;
  const t = useTranslations('announcements');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const upload = useCircularAttachmentUploadUrl();
  const { form, submit, save, isPublished } = useAnnouncementForm(props);
  const isLater = form.watch('publishAt') !== '';
  const action = announcement ? tCommon('save') : t(isLater ? 'schedule' : 'publish');

  return (
    <Modal
      open
      size="lg"
      title={t(announcement ? 'editTitle' : 'new')}
      description={isPublished ? t('alreadyTold') : undefined}
      onClose={onClose}
      dismissible={!form.formState.isDirty}
      isBusy={save.isPending}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <TextFields form={form} />
        {form.watch('kind') === 'CIRCULAIRE' && <DocumentField form={form} upload={upload} />}
        {!isPublished && (
          <FormField
            label={t('publishAt')}
            hint={t('publishAtHint')}
            error={form.formState.errors.publishAt?.message}
          >
            <Input type="datetime-local" {...form.register('publishAt')} />
          </FormField>
        )}
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(save.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending || upload.isPending}>
            {save.isPending ? tCommon('saving') : action}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function TextFields({ form }: { form: UseFormReturn<AnnouncementValues> }): JSX.Element {
  const t = useSchoolTexts('announcements');
  const tFields = useTranslations('fields');
  const { register } = form;
  const { errors } = form.formState;
  return (
    <>
      <FormField label={tFields('title')} error={errors.title?.message}>
        <Input required dir="auto" {...register('title')} />
      </FormField>
      <FormField label={t('body')} error={errors.body?.message}>
        <textarea required rows={7} dir="auto" className={TEXTAREA_CLASS} {...register('body')} />
      </FormField>
      <FormField label={t('readers')}>
        <select className={SELECT_CLASS} {...register('audience')}>
          {ANNOUNCEMENT_AUDIENCES.map((audience) => (
            <option key={audience} value={audience}>
              {t(`audiences.${audience}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={tFields('type')}>
        <select className={SELECT_CLASS} {...register('kind')}>
          <option value="NEWS">{t('kinds.NEWS')}</option>
          <option value="CIRCULAIRE">{t('kinds.CIRCULAIRE')}</option>
        </select>
      </FormField>
    </>
  );
}
