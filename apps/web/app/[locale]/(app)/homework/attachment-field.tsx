'use client';

import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { canBeShown } from '@/lib/api/classroom';
import { uploadHomeworkAttachment } from '@/lib/api/homework';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { AttachmentLink } from './attachment-link';

export interface AttachmentFieldProps {
  /** Where the file was sent; empty when there is none. */
  address: string;
  onChange: (address: string) => void;
  isSending: boolean;
  /** Tells the form to wait: saved meanwhile, the homework would go without its file. */
  onSending: (isSending: boolean) => void;
}

/** A file that goes with the homework: one at most. */
export function AttachmentField({ address, onChange, isSending, onSending }: AttachmentFieldProps) {
  const token = useAuthStore((s) => s.accessToken);
  const [error, setError] = useState<unknown>(null);

  async function send(file: File) {
    setError(null);
    onSending(true);
    try {
      onChange(await uploadHomeworkAttachment(requireToken(token), file));
    } catch (failure) {
      setError(failure);
    } finally {
      onSending(false);
    }
  }

  return (
    <section aria-label="Pièce jointe" className="space-y-2">
      <p className="text-sm font-medium">Pièce jointe</p>
      {address ? (
        <div className="flex flex-wrap items-center gap-3">
          {canBeShown(address) ? <AttachmentLink address={address} /> : <span>Fichier joint</span>}
          <Button type="button" variant="outline" size="sm" onClick={() => onChange('')}>
            Retirer la pièce jointe
          </Button>
        </div>
      ) : (
        <label className="inline-flex cursor-pointer items-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:bg-muted/40">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="sr-only"
            disabled={isSending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void send(file);
            }}
          />
          {isSending ? 'Envoi…' : 'Joindre un fichier'}
        </label>
      )}
      <NotSaved what="La pièce jointe n'est pas envoyée." error={error} />
    </section>
  );
}
