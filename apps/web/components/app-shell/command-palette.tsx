'use client';

import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

import { useModalDialog } from '@/components/ui/use-modal-dialog';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { filterCommands, type Command } from '@/lib/nav/commands';
import { useStudentCommands, type StudentCommands } from '@/lib/nav/use-student-commands';
import { cn } from '@/lib/utils';

/** What the search finds, in the words of the school. */
export function useSearchLabel(): string {
  return useSchoolTexts('shell.search')('label');
}

interface Props {
  open: boolean;
  /** What can be found without the server: the pages of the person's menu, and actions. */
  commands: Command[];
  onClose: () => void;
  onNavigate: (href: string) => void;
}

/** Search over the whole back-office. The focus stays in its box while the arrows move the highlight. */
export function CommandPalette({ open, ...props }: Props) {
  // Unmounted on close, so that it opens empty.
  return open ? <OpenPalette {...props} /> : null;
}

function OpenPalette({ commands, onClose, onNavigate }: Omit<Props, 'open'>) {
  const t = useTranslations('shell.search');
  const tCommon = useTranslations('common');
  const id = useId();
  const boxRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialogProps = useModalDialog({ onClose });
  const label = useSearchLabel();
  const students = useStudentCommands(query);
  const results = [...filterCommands(commands, query), ...students.results];
  const activeId = active < results.length ? optionId(id, active) : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  function choose(command: Command) {
    onClose();
    if (command.kind === 'goto') onNavigate(command.href);
    else command.run();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const last = Math.max(results.length - 1, 0);
    const actions: Record<string, () => void> = {
      ArrowDown: () => setActive(active < last ? active + 1 : 0),
      ArrowUp: () => setActive(active > 0 ? active - 1 : last),
      Enter: () => activeId && choose(results[active]),
    };
    if (!(event.key in actions)) return;
    event.preventDefault();
    actions[event.key]();
  }

  return (
    <dialog
      {...dialogProps}
      aria-label={t('title')}
      className="fixed inset-0 !m-0 h-full max-h-none w-full max-w-none items-start justify-center bg-black/40 p-4 text-foreground backdrop:bg-transparent open:flex sm:pt-[12vh]"
    >
      <div className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-border ps-4">
          <Search className="h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
          <input
            ref={boxRef}
            type="text"
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={results.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={activeId}
            autoComplete="off"
            placeholder={`${label}…`}
            value={query}
            onChange={(event) => {
              setActive(0);
              setQuery(event.target.value);
            }}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-ink-500 sm:text-sm"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-ink-500 hover:text-ink-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={tCommon('resultList')}
          className={cn(
            'min-h-0 overflow-y-auto py-2 sm:max-h-80',
            results.length === 0 && 'hidden',
          )}
        >
          {results.map((command, index) => (
            <li
              key={command.id}
              id={optionId(id, index)}
              role="option"
              aria-selected={index === active}
              // Keeps the focus, and the keyboard of a phone, in the box.
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(command)}
              className={cn(
                'flex cursor-pointer items-baseline justify-between gap-3 px-4 py-2 text-sm',
                index === active ? 'bg-paper-100 text-navy-900' : 'text-ink-700',
              )}
            >
              <span className="min-w-0 break-words">{command.label}</span>{' '}
              <span className="shrink-0 text-xs text-ink-500">{command.group}</span>
            </li>
          ))}
        </ul>
        <SearchStatus
          count={results.length}
          query={query}
          students={students}
          onRetry={() => {
            // The button goes away with the failure: do not leave the focus on it.
            boxRef.current?.focus();
            students.retry();
          }}
        />
      </div>
    </dialog>
  );
}

function optionId(paletteId: string, index: number): string {
  return `${paletteId}-option-${index}`;
}

interface SearchStatusProps {
  count: number;
  query: string;
  students: StudentCommands;
  onRetry: () => void;
}

/** What the list does not say by itself. The number of results is for screen readers only. */
function SearchStatus({ count, query, students, onRetry }: SearchStatusProps) {
  const t = useTranslations('common');
  const message = useSearchMessage(count, query, students);
  return (
    <div className={message ? 'px-4 py-3 text-sm text-ink-500' : 'sr-only'}>
      <p role="status" className="break-words">
        {message ?? t('results', { count })}
      </p>
      {students.failed && (
        <button type="button" onClick={onRetry} className="font-medium text-navy-900 underline">
          {t('retry')}
        </button>
      )}
    </div>
  );
}

function useSearchMessage(
  count: number,
  query: string,
  students: StudentCommands,
): string | undefined {
  const t = useSchoolTexts('shell.search');
  const tCommon = useTranslations('common');
  if (students.loading) return t('looking');
  if (students.failed) return t('failed');
  return count === 0 ? tCommon('noResultFor', { text: query.trim() }) : undefined;
}
