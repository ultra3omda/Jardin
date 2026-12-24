'use client';

import { Check, Copy, ExternalLink } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** How long the button says that the address was copied. */
const COPIED_SHOWN_MS = 3000;

interface CopyLinkProps {
  label: string;
  url: string;
  note?: string;
  /** For a page worth a visit, not for a link that belongs to somebody else. */
  canOpen?: boolean;
}

/** An address to pass on: shown, copied in one press, and opened when it makes sense. */
export function CopyLink({ label, url, note, canOpen = false }: CopyLinkProps) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle');

  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), COPIED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch {
      // The browser may forbid it: the address is selected, ready to be copied by hand.
      field.current?.select();
      setState('refused');
    }
  }

  const isCopied = state === 'copied';
  const hint =
    state === 'refused' ? 'Copie refusée par le navigateur : copiez la sélection.' : note;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Input
          ref={field}
          id={id}
          value={url}
          readOnly
          dir="ltr"
          aria-describedby={hint ? `${id}-note` : undefined}
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1 basis-56 bg-muted"
        />
        <Button type="button" variant="outline" onClick={() => void copy()}>
          {isCopied ? (
            <Check className="me-2 h-4 w-4 text-emerald-700" aria-hidden="true" />
          ) : (
            <Copy className="me-2 h-4 w-4" aria-hidden="true" />
          )}
          <span aria-live="polite">{isCopied ? 'Copié' : 'Copier'}</span>
          <span className="sr-only"> : {label}</span>
        </Button>
        {canOpen && (
          <Button asChild variant="outline">
            <a href={url} target="_blank" rel="noreferrer">
              <ExternalLink className="me-2 h-4 w-4" aria-hidden="true" />
              Ouvrir
              <span className="sr-only"> : {label} (nouvel onglet)</span>
            </a>
          </Button>
        )}
      </div>
      {hint && (
        <p id={`${id}-note`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
