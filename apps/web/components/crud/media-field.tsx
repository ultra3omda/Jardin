'use client';

import { useTranslations } from 'next-intl';

import { bringIntoView } from '@/lib/ui/bring-into-view';
import { FilePick } from './file-pick';
import { NotSaved } from './not-saved';
import { useFileSending } from './use-file-sending';

export interface SentMedia {
  kind: 'PHOTO' | 'VIDEO';
  url: string;
}

export interface MediaFieldProps {
  /** What is added, in the plural: "Photos", "Photos et films". */
  label: string;
  /** "Ajouter des photos" */
  addLabel: string;
  accept: string;
  max: number;
  media: SentMedia[];
  send: (token: string, file: File) => Promise<SentMedia>;
  onAdd: (media: SentMedia) => void;
  onRemove: (media: SentMedia) => void;
  /** Tells the form to wait: saved meanwhile, it would go without its files. */
  onSending: (isSending: boolean) => void;
}

/** The photos and films that go with a text: sent as they are chosen, seen, and taken away. */
export function MediaField({
  label,
  addLabel,
  accept,
  max,
  media,
  send,
  onAdd,
  onRemove,
  onSending,
}: MediaFieldProps) {
  const t = useTranslations('fields.media');
  const room = max - media.length;
  const { sendAll, isSending, error, isTooMany } = useFileSending({
    room,
    send,
    onSent: onAdd,
    onSending,
  });

  return (
    <section aria-label={label} className="space-y-2">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {media.map((one, index) => (
          <MediaItem key={one.url} media={one} number={index + 1} onRemove={() => onRemove(one)} />
        ))}
      </ul>
      {room > 0 && (
        <FilePick
          label={addLabel}
          accept={accept}
          multiple
          isSending={isSending}
          onPick={(files) => void sendAll(files)}
        />
      )}
      {isTooMany && (
        <p ref={bringIntoView} role="alert" className="text-xs text-destructive">
          {t('tooMany', { label, max, room })}
        </p>
      )}
      <NotSaved what={t('notSent')} error={error} comesIntoView />
    </section>
  );
}

function MediaItem({
  media: { kind, url },
  number,
  onRemove,
}: {
  media: SentMedia;
  number: number;
  onRemove: () => void;
}) {
  const t = useTranslations('fields.media');
  const tCommon = useTranslations('common');
  const isPhoto = kind === 'PHOTO';
  return (
    <li className="overflow-hidden rounded-md border bg-muted/30">
      {isPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known
        <img
          src={url}
          alt={t('photo', { number })}
          className="aspect-square w-full object-cover text-xs"
        />
      ) : (
        <p className="flex aspect-square w-full items-center justify-center text-sm">
          {t('film', { number })}
        </p>
      )}
      <button
        type="button"
        aria-label={t(isPhoto ? 'removePhoto' : 'removeFilm', { number })}
        onClick={onRemove}
        className="w-full px-2 py-1.5 text-xs font-medium text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {tCommon('remove')}
      </button>
    </li>
  );
}
