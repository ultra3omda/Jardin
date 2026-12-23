'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  AUDIENCE_LABELS,
  isPlanned,
  useSaveAnnouncement,
  type Announcement,
  type AnnouncementInput,
} from '@/lib/api/announcements';
import { useCircularAttachmentUploadUrl } from '@/lib/api/calendar';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import {
  announcementSchema,
  type AnnouncementValues,
} from '@/lib/validation/announcements.schemas';

interface Props {
  /** The one to correct; a new one without it. */
  announcement?: Announcement;
  onClose: () => void;
}

const DATE_IS_PAST = 'Cette date est passée. Laissez ce champ vide pour publier tout de suite.';

function useAnnouncementForm({ announcement, onClose }: Props) {
  const clock = useSchoolClock();
  const toast = useToast();
  const save = useSaveAnnouncement(announcement?.id);
  const isPublished = !!announcement && !isPlanned(announcement);
  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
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
      form.setError('publishAt', { message: DATE_IS_PAST }, { shouldFocus: true });
      return;
    }
    const saved = announcement
      ? 'Annonce modifiée.'
      : values.publishAt
        ? 'Annonce programmée.'
        : 'Annonce publiée.';
    save.mutate(toInput(values, clock, announcement), {
      onSuccess: () => {
        toast.success(saved);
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
  const errorText = useErrorMessage();
  const upload = useCircularAttachmentUploadUrl();
  const { form, submit, save, isPublished } = useAnnouncementForm(props);
  const isLater = form.watch('publishAt') !== '';
  const action = announcement ? 'Enregistrer' : isLater ? 'Programmer' : 'Publier';

  return (
    <Modal
      open
      size="lg"
      title={announcement ? "Modifier l'annonce" : 'Nouvelle annonce'}
      description={
        isPublished
          ? 'Ses destinataires ont déjà été prévenus : ils ne recevront pas de nouvelle notification.'
          : undefined
      }
      onClose={onClose}
      dismissible={!form.formState.isDirty}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <TextFields form={form} />
        {form.watch('kind') === 'CIRCULAIRE' && <DocumentField form={form} upload={upload} />}
        {!isPublished && (
          <FormField
            label="Date de publication"
            hint="Laissez vide pour publier tout de suite. Les destinataires sont prévenus à la publication, pas avant."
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
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={save.isPending || upload.isPending}>
            {save.isPending ? 'Enregistrement…' : action}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function TextFields({ form }: { form: UseFormReturn<AnnouncementValues> }): JSX.Element {
  const { register } = form;
  const { errors } = form.formState;
  return (
    <>
      <FormField label="Titre" error={errors.title?.message}>
        <Input required dir="auto" {...register('title')} />
      </FormField>
      <FormField label="Message" error={errors.body?.message}>
        <textarea required rows={7} dir="auto" className={TEXTAREA_CLASS} {...register('body')} />
      </FormField>
      <FormField label="Destinataires">
        <select className={SELECT_CLASS} {...register('audience')}>
          {Object.entries(AUDIENCE_LABELS).map(([audience, label]) => (
            <option key={audience} value={audience}>
              {label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Type">
        <select className={SELECT_CLASS} {...register('kind')}>
          <option value="NEWS">Actualité</option>
          <option value="CIRCULAIRE">Circulaire (PDF)</option>
        </select>
      </FormField>
    </>
  );
}

interface DocumentFieldProps {
  form: UseFormReturn<AnnouncementValues>;
  upload: ReturnType<typeof useCircularAttachmentUploadUrl>;
}

function DocumentField({ form, upload }: DocumentFieldProps): JSX.Element {
  const errorText = useErrorMessage();
  const documentUrl = form.watch('attachmentUrl');
  const send = (file: File): void =>
    upload.mutate(file, {
      onSuccess: (url) =>
        form.setValue('attachmentUrl', url, { shouldDirty: true, shouldValidate: true }),
    });

  return (
    <div>
      <FormField
        label="Document PDF"
        hint={
          upload.isPending
            ? 'Envoi du document…'
            : documentUrl
              ? 'Le document est joint. Choisissez un autre fichier pour le remplacer.'
              : undefined
        }
        error={
          upload.error ? errorText(upload.error) : form.formState.errors.attachmentUrl?.message
        }
      >
        <input
          type="file"
          accept="application/pdf"
          required={!documentUrl}
          disabled={upload.isPending}
          onChange={({ target }) => {
            const file = target.files?.[0];
            if (file) send(file);
            // Lets the same file be chosen again after a failure.
            target.value = '';
          }}
          className="block w-full text-sm text-muted-foreground file:me-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
      </FormField>
      {documentUrl && (
        <a
          href={documentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-block text-sm font-medium text-ambre-600 hover:underline"
        >
          Ouvrir le document <span className="sr-only">(nouvel onglet)</span>
        </a>
      )}
    </div>
  );
}
