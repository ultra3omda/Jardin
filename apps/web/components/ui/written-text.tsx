import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/** What somebody wrote, with its line breaks. Each line runs its own way, French or Arabic. */
export function WrittenText({ className, ...props }: ComponentProps<'p'>): JSX.Element {
  return (
    <p
      dir="auto"
      className={cn('whitespace-pre-line break-words [unicode-bidi:plaintext]', className)}
      {...props}
    />
  );
}
