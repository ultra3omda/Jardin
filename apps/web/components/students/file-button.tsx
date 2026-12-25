import { forwardRef, type ReactNode } from 'react';

interface Props {
  accept: string;
  onChoose: (file: File) => void;
  disabled?: boolean;
  /** The id of the text that says what is wrong with the file, when something is. */
  errorId?: string;
  children: ReactNode;
}

/** A button that opens the file chooser of the computer, for one file. */
export const FileButton = forwardRef<HTMLInputElement, Props>(function FileButton(
  { accept, onChoose, disabled = false, errorId, children },
  input,
) {
  return (
    <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-input bg-background px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:bg-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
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
