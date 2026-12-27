'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormControl, FormItem, FormLabel } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { uploadJournalPhoto } from '@/lib/api/journal';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { bringIntoView } from '@/lib/ui/bring-into-view';

export interface JournalPhotoFieldProps {
  /** Address of the photo, empty when there is none. */
  value: string;
  onChange: (address: string) => void;
  /** Tells the form to wait: saved meanwhile, the entry would go without its photo. */
  onSending: (isSending: boolean) => void;
}

export function JournalPhotoField({ value, onChange, onSending }: JournalPhotoFieldProps) {
  const t = useTranslations('journal');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isSending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function send(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !accessToken) return;
    setError(null);
    setSending(true);
    onSending(true);
    try {
      onChange(await uploadJournalPhoto(accessToken, file));
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
      onSending(false);
    }
  }

  return (
    <FormItem>
      <FormLabel>{t('photo')}</FormLabel>
      {value ? (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
          <img
            src={value}
            alt={t('photo')}
            className="h-40 w-full rounded-lg border border-hairline bg-sunken object-cover text-sm"
          />
          <Button type="button" variant="outline" size="sm" onClick={() => onChange('')}>
            {t('removePhoto')}
          </Button>
        </div>
      ) : (
        <FormControl>
          <Input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={isSending}
            onChange={(event) => void send(event.target)}
          />
        </FormControl>
      )}
      {isSending && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('sendingPhoto')}
        </p>
      )}
      {error !== null && (
        <p ref={bringIntoView} role="alert" className="text-sm text-negative">
          {errorMessage(error)}
        </p>
      )}
    </FormItem>
  );
}
