'use client';

import { useEffect, useState, type ChangeEvent } from 'react';

import { Button } from '@/components/ui/button';
import { resizeImage } from '@/lib/ui/resize-image';

/** A photo to send, `null` to remove the one there is, `undefined` to leave it as it is. */
export type PhotoChoice = File | null | undefined;

interface Props {
  /** The photo already on the file. */
  current?: string | null;
  initials: string;
  value: PhotoChoice;
  onChange: (value: PhotoChoice) => void;
}

const SIDE = 80;
const UNREADABLE = 'Cette image ne peut pas être lue. Choisissez une photo JPEG, PNG ou WebP.';

/**
 * Chooses, replaces or removes the photo of a pupil. The photo is reduced on the spot, so what
 * is shown is what will be sent. Nothing leaves the browser before the form is saved.
 */
export function PhotoUpload({ current, initials, value, onChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const chosen = usePreview(value);
  const shown = value === undefined ? current : chosen;

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Emptied so that the same file can be chosen again once it was removed.
    event.target.value = '';
    if (!file) return;
    setError(null);
    try {
      onChange(await resizeImage(file));
    } catch {
      setError(UNREADABLE);
    }
  }

  return (
    <div className="flex items-center gap-4">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shown}
          alt=""
          width={SIDE}
          height={SIDE}
          className="h-20 w-20 rounded-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-20 w-20 items-center justify-center rounded-full bg-muted text-lg font-semibold"
        >
          {initials || '?'}
        </div>
      )}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-input bg-background px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:bg-accent">
            {shown ? 'Changer la photo' : 'Choisir une photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={choose}
              className="sr-only"
            />
          </label>
          {shown && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(current ? null : undefined)}
            >
              Retirer la photo
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">JPEG, PNG ou WebP</p>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** An address the browser can show the chosen file from, for as long as it is on screen. */
function usePreview(value: PhotoChoice): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!value) return setUrl(null);
    const address = URL.createObjectURL(value);
    setUrl(address);
    return () => URL.revokeObjectURL(address);
  }, [value]);
  return url;
}
