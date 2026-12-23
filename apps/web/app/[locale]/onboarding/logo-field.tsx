'use client';

import { useTranslations } from 'next-intl';
import { useState, type ChangeEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { getBrandingUploadUrl } from '@/lib/api/client';
import { uploadToStorage } from '@/lib/api/http';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const ACCEPTED_TYPES = 'image/png,image/jpeg,image/svg+xml';

/** Sends the chosen picture at once, and says how it went; the form keeps its address. */
export function LogoField({ onSent }: { onSent: (url: string) => void }) {
  const t = useTranslations('onboarding');
  const errorMessage = useErrorMessage();
  const token = useAuthStore((s) => s.accessToken);
  const [state, setState] = useState<'empty' | 'sending' | 'sent'>('empty');
  const [failure, setFailure] = useState<unknown>(null);

  async function send({ target }: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = target.files?.[0];
    if (!file || !token) return;
    setState('sending');
    setFailure(null);
    try {
      const { uploadUrl, finalUrl } = await getBrandingUploadUrl(token, 'logo', file.type);
      await uploadToStorage(uploadUrl, file);
      onSent(finalUrl);
      setState('sent');
    } catch (error) {
      setFailure(error);
      setState('empty');
    }
  }

  return (
    <div>
      <FormField
        label={t('logo')}
        hint={t('logoHint')}
        error={failure ? `${errorMessage(failure)} ${t('logoLater')}` : null}
      >
        <input
          type="file"
          accept={ACCEPTED_TYPES}
          onChange={(event) => void send(event)}
          disabled={state === 'sending'}
          className="block w-full text-sm"
        />
      </FormField>
      <p role="status" className="mt-1 text-sm text-muted-foreground">
        {state === 'sending' && t('logoSending')}
        {state === 'sent' && t('logoReady')}
      </p>
    </div>
  );
}
