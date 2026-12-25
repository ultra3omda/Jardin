'use client';

import { useTranslations } from 'next-intl';

export interface FilePickProps {
  /** "Ajouter des photos" */
  label: string;
  /** The types the school accepts, as an `<input type="file">` reads them. */
  accept: string;
  multiple?: boolean;
  isSending: boolean;
  onPick: (files: File[]) => void;
}

/** A button that opens the files of the device, and says while they are being sent. */
export function FilePick({ label, accept, multiple, isSending, onPick }: FilePickProps) {
  const t = useTranslations('common');
  return (
    <label className="relative inline-flex cursor-pointer items-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:bg-muted/40">
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        disabled={isSending}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          // The same file can be chosen again after a failure.
          event.target.value = '';
          onPick(files);
        }}
      />
      {isSending ? t('sending') : label}
    </label>
  );
}
