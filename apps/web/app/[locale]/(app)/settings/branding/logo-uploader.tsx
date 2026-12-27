'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useRef, useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { sendBrandingPicture } from '@/lib/api/client';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { bringIntoView } from '@/lib/ui/bring-into-view';

export const LARGEST_KB = 500;
const BYTES_PER_KB = 1024;

const PICTURES = ['image/png', 'image/jpeg', 'image/svg+xml'];

/** What differs between the two pictures of a school. */
const KINDS = {
  logo: { types: PICTURES, side: 80 },
  favicon: { types: [...PICTURES, 'image/x-icon', 'image/vnd.microsoft.icon'], side: 32 },
} as const;

interface LogoUploaderProps {
  kind: keyof typeof KINDS;
  url: string | null;
  /** The address of the picture just sent, or `null` once it is taken off. */
  onChange: (url: string | null) => void;
}

/**
 * One picture of the school. The file goes straight to the storage as soon as it is chosen; the
 * form then keeps its address.
 */
export function LogoUploader({ kind, url, onChange }: LogoUploaderProps) {
  const { types, side } = KINDS[kind];
  const t = useTranslations('settings.look');
  const tCommon = useTranslations('common');
  const token = useAuthStore((s) => s.accessToken);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  function choose(next: string | null, nextState: 'idle' | 'sent') {
    onChange(next);
    setState(nextState);
  }

  function whatIsWrong({ type, size }: File): string | null {
    if (!types.includes(type)) return t(`${kind}.format`);
    const kb = Math.ceil(size / BYTES_PER_KB);
    return kb > LARGEST_KB ? t('tooHeavy', { max: LARGEST_KB, size: kb }) : null;
  }

  async function send(file: File): Promise<void> {
    setFailure(null);
    setState('idle');
    const wrong = whatIsWrong(file);
    setProblem(wrong);
    if (wrong) return;
    setState('sending');
    try {
      choose(await sendBrandingPicture(requireToken(token), kind, file), 'sent');
    } catch (error) {
      setFailure(error);
      setState('idle');
    }
  }

  return (
    <div role="group" aria-label={t(`${kind}.title`)} className="space-y-2">
      <p className="text-sm font-medium text-foreground">{t(`${kind}.title`)}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Preview url={url} side={side} />
        <input
          ref={input}
          type="file"
          hidden
          accept={types.join(',')}
          aria-label={t(`${kind}.file`)}
          onChange={({ target }) => {
            const file = target.files?.[0];
            // The same file can be chosen again after a failure.
            target.value = '';
            if (file) void send(file);
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={state === 'sending'}
          onClick={() => input.current?.click()}
        >
          {state === 'sending' ? tCommon('sending') : t(`${kind}.${url ? 'change' : 'add'}`)}
        </Button>
        {url && (
          <Button
            type="button"
            variant="ghost"
            disabled={state === 'sending'}
            onClick={() => choose(null, 'idle')}
          >
            {t(`${kind}.remove`)}
          </Button>
        )}
      </div>
      {problem && (
        <p ref={bringIntoView} role="alert" className="text-sm text-negative">
          {problem}
        </p>
      )}
      <NotSaved what={t(`${kind}.notSent`)} error={failure} comesIntoView />
      <p role="status" className="text-sm text-muted-foreground">
        {state === 'sent' && t('sent')}
      </p>
    </div>
  );
}

function Preview({ url, side }: { url: string | null; side: number }) {
  const size = { width: side, height: side };
  if (url) {
    return (
      <Image
        src={url}
        alt=""
        {...size}
        style={size}
        className="rounded-sm border border-hairline bg-card object-contain"
        unoptimized
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={size}
      className="rounded-sm border border-dashed border-control bg-sunken"
    />
  );
}
