'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { getBrandingUploadUrl } from '@/lib/api/client';
import { uploadToStorage } from '@/lib/api/http';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const LARGEST_KB = 500;
const BYTES_PER_KB = 1024;

const PICTURES = ['image/png', 'image/jpeg', 'image/svg+xml'];

/** What differs between the two pictures of a school. */
const KINDS = {
  logo: {
    title: 'Logo',
    the: 'le logo',
    of: 'du logo',
    notSent: 'Le logo n’est pas envoyé.',
    types: PICTURES,
    formats: 'PNG, JPEG ou SVG',
    side: 80,
  },
  favicon: {
    title: 'Icône de l’onglet du navigateur',
    the: 'l’icône',
    of: 'de l’icône',
    notSent: 'L’icône n’est pas envoyée.',
    types: [...PICTURES, 'image/x-icon', 'image/vnd.microsoft.icon'],
    formats: 'PNG, JPEG, SVG ou ICO',
    side: 32,
  },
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
  const { title, the, of, notSent, types, formats, side } = KINDS[kind];
  const token = useAuthStore((s) => s.accessToken);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  function choose(next: string | null, nextState: 'idle' | 'sent') {
    onChange(next);
    setState(nextState);
  }

  async function send(file: File): Promise<void> {
    setFailure(null);
    setState('idle');
    const wrong = whatIsWrong(file, types, formats);
    setProblem(wrong);
    if (wrong) return;
    setState('sending');
    try {
      const place = await getBrandingUploadUrl(requireToken(token), kind, file.type);
      await uploadToStorage(place.uploadUrl, file);
      choose(place.finalUrl, 'sent');
    } catch (error) {
      setFailure(error);
      setState('idle');
    }
  }

  return (
    <div role="group" aria-label={title} className="space-y-2">
      <p className="text-sm font-medium">{title}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Preview url={url} side={side} />
        <input
          ref={input}
          type="file"
          hidden
          accept={types.join(',')}
          aria-label={`Fichier ${of}`}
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
          {state === 'sending' ? 'Envoi…' : `${url ? 'Changer' : 'Ajouter'} ${the}`}
        </Button>
        {url && (
          <Button
            type="button"
            variant="ghost"
            disabled={state === 'sending'}
            onClick={() => choose(null, 'idle')}
          >
            Retirer {the}
          </Button>
        )}
      </div>
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
      <NotSaved what={notSent} error={failure} />
      <p role="status" className="text-sm text-muted-foreground">
        {state === 'sent' && 'Image envoyée. Enregistrez pour l’appliquer.'}
      </p>
    </div>
  );
}

function whatIsWrong(file: File, types: readonly string[], formats: string): string | null {
  if (!types.includes(file.type)) return `Choisissez une image au format ${formats}.`;
  if (file.size > LARGEST_KB * BYTES_PER_KB) {
    return `Choisissez une image de ${LARGEST_KB} Ko au plus : celle-ci en fait ${Math.ceil(file.size / BYTES_PER_KB)}.`;
  }
  return null;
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
        className="rounded border object-contain"
        unoptimized
      />
    );
  }
  return (
    <span aria-hidden="true" style={size} className="rounded border border-dashed bg-muted/40" />
  );
}
