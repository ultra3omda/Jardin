import { forwardRef, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  accept: string;
  onChoose: (file: File) => void;
  disabled?: boolean;
  /** The id of the text that says what is wrong with the file, when something is. */
  errorId?: string;
  /** `main` where choosing the file is what the screen waits for. */
  look?: keyof typeof LOOK;
  children: ReactNode;
}

/** The looks of `Button`, for a label: the input it holds is what the keyboard reaches. */
const LOOK = {
  outline: 'border border-control bg-card text-foreground hover:bg-sunken',
  main: 'bg-primary text-primary-foreground hover:bg-primary-hover',
} as const;

/** A button that opens the file chooser of the computer, for one file. */
export const FileButton = forwardRef<HTMLInputElement, Props>(function FileButton(
  { accept, onChoose, disabled = false, errorId, look = 'outline', children },
  input,
) {
  return (
    <label
      className={cn(
        'inline-flex h-11 cursor-pointer items-center gap-2 rounded-md px-4 text-sm font-semibold ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:border-transparent has-[:disabled]:bg-sunken has-[:disabled]:text-disabled',
        LOOK[look],
      )}
    >
      {children}
      <input
        ref={input}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Emptied, or the browser would not notice the same file chosen again once corrected.
          event.target.value = '';
          if (file) onChoose(file);
        }}
      />
    </label>
  );
});
