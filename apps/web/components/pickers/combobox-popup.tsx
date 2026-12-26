'use client';

import { Check, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  /** Secondary text shown muted: e-mail, class… */
  hint?: string;
}

export interface ComboboxList {
  search: string;
  onSearchChange: (search: string) => void;
  searchLabel: string;
  options: ComboboxOption[];
  /** Shown in place of the options: nothing typed yet, search in progress, no result. */
  message?: string;
  /** Offered next to the message when the search failed. */
  onRetry?: () => void;
}

interface ComboboxPopupProps {
  id: string;
  value: string;
  list: ComboboxList;
  onChoose: (value: string) => void;
  onClose: () => void;
}

/** Search box and results. The focus stays in the box while the arrows move the highlight. */
export function ComboboxPopup({ id, value, list, onChoose, onClose }: ComboboxPopupProps) {
  const t = useTranslations('common');
  const { search, onSearchChange, searchLabel, message, onRetry } = list;
  const options = message ? [] : list.options;
  const popupRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(() =>
    Math.max(
      options.findIndex((option) => option.value === value),
      0,
    ),
  );
  const activeId = active < options.length ? optionId(id, active) : undefined;

  // The popup grows with the results, and the dialog around it scrolls: keep both in view.
  useEffect(() => {
    popupRef.current?.scrollIntoView({ block: 'nearest' });
  }, [options.length]);
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const last = Math.max(options.length - 1, 0);
    const actions: Record<string, () => void> = {
      ArrowDown: () => setActive(active < last ? active + 1 : 0),
      ArrowUp: () => setActive(active > 0 ? active - 1 : last),
      Enter: () => activeId && onChoose(options[active].value),
      Escape: onClose,
    };
    if (!(event.key in actions)) return;
    // These keys must neither submit the form nor close the dialog around the picker.
    event.preventDefault();
    actions[event.key]();
  }

  return (
    <div
      ref={popupRef}
      id={id}
      className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-hairline bg-card text-foreground shadow-floating"
    >
      <div className="flex min-h-11 items-center gap-2 border-b border-hairline px-3">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={searchRef}
          autoFocus
          type="text"
          role="combobox"
          aria-label={searchLabel}
          aria-autocomplete="list"
          aria-expanded={!message}
          aria-controls={message ? undefined : `${id}-list`}
          aria-activedescendant={activeId}
          value={search}
          onChange={(event) => {
            setActive(0);
            onSearchChange(event.target.value);
          }}
          onKeyDown={onKeyDown}
          placeholder={`${searchLabel}…`}
          className="w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-sm"
        />
      </div>
      <div className={message ? 'px-3 py-2 text-sm text-muted-foreground' : 'sr-only'}>
        <p role="status">{message ?? t('results', { count: options.length })}</p>
        {onRetry && message ? (
          <button
            type="button"
            className="font-semibold text-primary underline underline-offset-2"
            onClick={() => {
              // The button goes away with the failure: do not leave the focus on it.
              searchRef.current?.focus();
              onRetry();
            }}
          >
            {t('retry')}
          </button>
        ) : null}
      </div>
      {message ? null : (
        <ComboboxOptions
          id={id}
          value={value}
          options={options}
          active={active}
          onChoose={onChoose}
        />
      )}
    </div>
  );
}

function optionId(popupId: string, index: number): string {
  return `${popupId}-option-${index}`;
}

interface ComboboxOptionsProps extends Pick<ComboboxPopupProps, 'id' | 'value' | 'onChoose'> {
  options: ComboboxOption[];
  active: number;
}

function ComboboxOptions({ id, value, options, active, onChoose }: ComboboxOptionsProps) {
  const t = useTranslations('common');
  return (
    <ul
      id={`${id}-list`}
      role="listbox"
      aria-label={t('resultList')}
      className="max-h-[min(15rem,30vh)] overflow-y-auto py-1"
    >
      {options.map((option, index) => (
        <li
          key={option.value}
          id={optionId(id, index)}
          role="option"
          aria-selected={option.value === value}
          // Keeps the focus, and the keyboard of a phone, in the search box.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChoose(option.value)}
          className={cn(
            'flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-accent',
            index === active && 'bg-accent',
          )}
        >
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="font-medium text-foreground">{option.label}</span>{' '}
            {option.hint ? (
              <span className="text-sm text-muted-foreground">{option.hint}</span>
            ) : null}
          </span>
          {option.value === value ? (
            <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
