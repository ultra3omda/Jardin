'use client';

import { useTranslations } from 'next-intl';

import { FilePick } from '@/components/crud/file-pick';
import { NotSaved } from '@/components/crud/not-saved';
import { useFileSending } from '@/components/crud/use-file-sending';
import { Button } from '@/components/ui/button';
import { canBeShown } from '@/lib/api/classroom';
import { uploadHomeworkAttachment } from '@/lib/api/homework';
import { AttachmentLink } from './attachment-link';

export interface AttachmentFieldProps {
  /** Where the file was sent; empty when there is none. */
  address: string;
  onChange: (address: string) => void;
  /** Tells the form to wait: saved meanwhile, the homework would go without its file. */
  onSending: (isSending: boolean) => void;
}

/** A file that goes with the homework: one at most. */
export function AttachmentField({ address, onChange, onSending }: AttachmentFieldProps) {
  const t = useTranslations('homework');
  const { sendAll, isSending, error } = useFileSending({
    room: 1,
    send: uploadHomeworkAttachment,
    onSent: onChange,
    onSending,
  });

  return (
    <section aria-label={t('attachment')} className="space-y-2">
      <p className="text-sm font-medium">{t('attachment')}</p>
      {address ? (
        <div className="flex flex-wrap items-center gap-3">
          {canBeShown(address) ? (
            <AttachmentLink address={address} />
          ) : (
            <span>{t('attached')}</span>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => onChange('')}>
            {t('detachFile')}
          </Button>
        </div>
      ) : (
        <FilePick
          label={t('attach')}
          accept="image/png,image/jpeg,image/webp,application/pdf"
          isSending={isSending}
          onPick={(files) => void sendAll(files)}
        />
      )}
      <NotSaved what={t('attachmentNotSent')} error={error} comesIntoView />
    </section>
  );
}
