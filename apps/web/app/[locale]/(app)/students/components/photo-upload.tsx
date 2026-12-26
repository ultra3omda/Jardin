'use client';

import { PORTRAIT_SIDE } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';

import { FileButton } from '@/components/students/file-button';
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
  /** Why the chosen photo was not taken, once the form was sent. */
  error?: string | null;
}

const SIDE = 80;

/**
 * Chooses, replaces or removes the photo of a pupil. The photo is reduced on the spot, so what
 * is shown is what will be sent. Nothing leaves the browser before the form is saved.
 */
export function PhotoUpload({ current, initials, value, onChange, error }: Props) {
  const t = useTranslations('students');
  const [isUnreadable, setIsUnreadable] = useState(false);
  const chosen = usePreview(value);
  const shown = value === undefined ? current : chosen;
  const problem = isUnreadable ? t('photoUnreadable') : error;
  const errorId = useId();
  const button = useRef<HTMLInputElement>(null);
  // Whoever pressed « Enregistrer » is at the other end of the form: like any field at fault,
  // this one comes to them.
  useEffect(() => {
    if (error) button.current?.focus();
  }, [error]);

  async function choose(file: File) {
    setIsUnreadable(false);
    try {
      onChange(await resizeImage(file, PORTRAIT_SIDE));
    } catch {
      setIsUnreadable(true);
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
          className="h-20 w-20 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
        >
          {initials || '?'}
        </div>
      )}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <FileButton
            ref={button}
            accept="image/jpeg,image/png,image/webp"
            onChoose={choose}
            errorId={problem ? errorId : undefined}
          >
            {shown ? t('changePhoto') : t('choosePhoto')}
          </FileButton>
          {shown && (
            <Button
              type="button"
              variant="ghost"
              // A photo just chosen is forgotten first, and the one of the file shown again.
              onClick={() => onChange(value || !current ? undefined : null)}
            >
              {t('removePhoto')}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{t('photoFormats')}</p>
        {problem && (
          <p id={errorId} className="text-sm text-negative" role="alert">
            {problem}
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
