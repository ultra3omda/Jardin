'use client';

import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Input } from '@/components/ui/input';

/** Long enough to type a name without one request per letter. */
const PAUSE_MS = 300;

export interface SearchFieldProps {
  /** What is searched for: "Rechercher une activité". */
  label: string;
  /** Receives what was typed, once the typing pauses. */
  onSearch: (text: string) => void;
}

/** Search box above a list. Keep it out of what the list replaces while it loads. */
export function SearchField({ label, onSearch }: SearchFieldProps) {
  const [text, setText] = useState('');
  const pause = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(pause.current), []);

  function type(typed: string) {
    setText(typed);
    clearTimeout(pause.current);
    pause.current = setTimeout(() => onSearch(typed.trim()), PAUSE_MS);
  }

  return (
    <div className="relative max-w-md">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={`${label}…`}
        className="ps-9"
        value={text}
        onChange={(event) => type(event.target.value)}
      />
    </div>
  );
}
