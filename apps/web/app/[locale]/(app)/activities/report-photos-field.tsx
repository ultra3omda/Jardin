'use client';

import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { uploadReportPhoto } from '@/lib/api/activity-reports';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { MAX_REPORT_PHOTOS } from '@/lib/validation/activity-reports.schemas';

export interface ReportPhotosFieldProps {
  activityId: string;
  photoUrls: string[];
  /** Receives how the photos change: several are sent one after the other. */
  onChange: (change: (photoUrls: string[]) => string[]) => void;
  /** Tells the form to wait: saved meanwhile, the report would go without its photos. */
  onSending: (isSending: boolean) => void;
}

export function ReportPhotosField({
  activityId,
  photoUrls,
  onChange,
  onSending,
}: ReportPhotosFieldProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isSending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [isTooMany, setTooMany] = useState(false);
  const room = MAX_REPORT_PHOTOS - photoUrls.length;

  async function send(files: File[]) {
    setError(null);
    setTooMany(files.length > room);
    if (files.length === 0 || files.length > room) return;
    setSending(true);
    onSending(true);
    try {
      for (const file of files) {
        const address = await uploadReportPhoto(requireToken(accessToken), activityId, file);
        // One by one: those already sent stay when the next one fails.
        onChange((sent) => [...sent, address]);
      }
    } catch (failure) {
      setError(failure);
    } finally {
      setSending(false);
      onSending(false);
    }
  }

  return (
    <section aria-label="Photos" className="space-y-2">
      <p className="text-sm font-medium text-navy-900">Photos</p>
      {photoUrls.length === 0 && (
        <p className="text-xs text-muted-foreground">Aucune photo ajoutée.</p>
      )}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photoUrls.map((url, index) => (
          <li key={url} className="overflow-hidden rounded-md border bg-muted/30">
            {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
            <img
              src={url}
              alt={`Photo ${index + 1}`}
              className="aspect-square w-full object-cover text-xs"
            />
            <button
              type="button"
              aria-label={`Retirer la photo ${index + 1}`}
              onClick={() => onChange((sent) => sent.filter((other) => other !== url))}
              className="w-full px-2 py-1.5 text-xs font-medium text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              Retirer
            </button>
          </li>
        ))}
      </ul>
      <label className="inline-flex cursor-pointer items-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:bg-muted/40">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="sr-only"
          disabled={isSending}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            void send(files);
          }}
        />
        {isSending ? 'Envoi…' : 'Ajouter des photos'}
      </label>
      {isTooMany && (
        <p role="alert" className="text-xs text-destructive">
          {`Un rapport contient ${MAX_REPORT_PHOTOS} photos au plus : choisissez-en ${room} au maximum.`}
        </p>
      )}
      <NotSaved what="Une photo n'est pas envoyée." error={error} />
    </section>
  );
}
