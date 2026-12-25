'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';

import { FilePick } from '@/components/crud/file-pick';
import { FormField } from '@/components/crud/form-page';
import type { useCircularAttachmentUploadUrl } from '@/lib/api/calendar';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { bringIntoView } from '@/lib/ui/bring-into-view';
import type { AnnouncementValues } from '@/lib/validation/announcements.schemas';

interface Props {
  form: UseFormReturn<AnnouncementValues>;
  /** Kept by the form: it waits for the end of the sending. */
  upload: ReturnType<typeof useCircularAttachmentUploadUrl>;
}

/** The PDF of a circular: sent as soon as it is chosen, before the announcement itself. */
export function DocumentField({ form, upload }: Props): JSX.Element {
  const t = useTranslations('announcements');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const documentUrl = form.watch('attachmentUrl');
  const send = (file: File): void =>
    upload.mutate(file, {
      onSuccess: (url) =>
        form.setValue('attachmentUrl', url, { shouldDirty: true, shouldValidate: true }),
    });

  return (
    <FormField
      label={t('document')}
      required
      error={
        upload.error ? (
          <span ref={bringIntoView}>{errorText(upload.error)}</span>
        ) : (
          form.formState.errors.attachmentUrl?.message
        )
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        {documentUrl && (
          <a
            href={documentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-ambre-600 hover:underline"
          >
            {t('openDocument')} <span className="sr-only">{tCommon('newTab')}</span>
          </a>
        )}
        <FilePick
          label={t(documentUrl ? 'replace' : 'attach')}
          accept="application/pdf"
          isSending={upload.isPending}
          onPick={([file]) => {
            if (file) send(file);
          }}
        />
      </div>
    </FormField>
  );
}
