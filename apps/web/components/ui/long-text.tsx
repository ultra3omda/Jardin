'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { cn } from '@/lib/utils';

/** Up to there, a text is shown whole: a button for its last words would be no help. */
const SHORT_TEXT = { characters: 280, lines: 6 };
const EXCERPT = { characters: 200, lines: 4 };

/** The beginning of a long text, cut after a whole word; a short one as it is. */
export function excerptOf(text: string): string {
  const lines = text.split('\n');
  if (text.length <= SHORT_TEXT.characters && lines.length <= SHORT_TEXT.lines) return text;

  const start = lines.slice(0, EXCERPT.lines).join('\n');
  if (start.length <= EXCERPT.characters) return `${start.trimEnd()}…`;
  const cut = start.slice(0, EXCERPT.characters);
  // A single word longer than the excerpt has no better place to be cut.
  return `${cut.replace(/\s+\S*$/, '') || cut}…`;
}

interface Props {
  text: string;
  /** What is being read; it completes the name of the button for screen readers. */
  about: string;
  className?: string;
}

/** A text of any length, with its line breaks: its beginning, and a button for the rest. */
export function LongText({ text, about, className }: Props): JSX.Element {
  const t = useTranslations('common');
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const excerpt = excerptOf(text);
  return (
    <div>
      <p
        id={id}
        // Each line runs the way it is written, French or Arabic.
        dir="auto"
        className={cn('whitespace-pre-line break-words [unicode-bidi:plaintext]', className)}
      >
        {isOpen ? text : excerpt}
      </p>
      {excerpt !== text && (
        <button
          type="button"
          aria-label={t(isOpen ? 'readLessOf' : 'readMoreOf', { name: about })}
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => setIsOpen(!isOpen)}
          className="mt-1 rounded-sm py-1 text-sm font-medium text-ambre-600 hover:underline"
        >
          {t(isOpen ? 'readLess' : 'readMore')}
        </button>
      )}
    </div>
  );
}
