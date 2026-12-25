'use client';

import { ChevronsUpDown, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ButtonHTMLAttributes,
} from 'react';

import { cn } from '@/lib/utils';

import { ComboboxPopup, type ComboboxList } from './combobox-popup';

/** What a form hands to the control it labels; the pickers pass it on to the field. */
export type ComboboxFieldProps = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | 'id'
  | 'disabled'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-describedby'
  | 'aria-invalid'
  | 'aria-required'
>;

interface ComboboxProps extends ComboboxFieldProps {
  value: string;
  /** Receives an empty string when the field is cleared. */
  onChange: (value: string) => void;
  /** Text of the current value. */
  valueLabel: string;
  placeholder: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: ComboboxList;
}

/**
 * Searchable single choice, shared by the pickers: a field that shows the current value and
 * opens a list with its own search box. The caller owns the search, so that it can filter
 * options it already has or query the API.
 */
export const Combobox = forwardRef<HTMLButtonElement, ComboboxProps>(function Combobox(
  { value, onChange, valueLabel, placeholder, open, onOpenChange, list, ...fieldProps },
  ref,
) {
  const popupId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => fieldRef.current as HTMLButtonElement);
  const { onSearchChange } = list;

  const dismiss = useCallback(() => {
    onOpenChange(false);
    onSearchChange('');
  }, [onOpenChange, onSearchChange]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    function onMouseDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) dismiss();
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open, dismiss]);

  function close() {
    dismiss();
    fieldRef.current?.focus();
  }

  function choose(next: string) {
    onChange(next);
    close();
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        // Tab went on to the next field.
        const next = event.relatedTarget;
        if (open && next && !event.currentTarget.contains(next)) dismiss();
      }}
    >
      <button
        {...fieldProps}
        ref={fieldRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        onClick={() => (open ? close() : onOpenChange(true))}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          onOpenChange(true);
        }}
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          value ? 'pe-10' : 'text-muted-foreground',
        )}
      >
        <span className="truncate">{value ? valueLabel : placeholder}</span>
        {value ? null : <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden />}
      </button>
      {value && !fieldProps.disabled ? (
        <ClearButton valueLabel={valueLabel} onClick={() => choose('')} />
      ) : null}
      {open ? (
        <ComboboxPopup id={popupId} value={value} list={list} onChoose={choose} onClose={close} />
      ) : null}
    </div>
  );
});

function ClearButton({ valueLabel, onClick }: { valueLabel: string; onClick: () => void }) {
  const t = useTranslations('common');
  return (
    <button
      type="button"
      aria-label={t('clear', { value: valueLabel })}
      onClick={onClick}
      className="absolute end-1 top-1 flex h-8 w-8 items-center justify-center rounded-md opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <X className="h-4 w-4" aria-hidden />
    </button>
  );
}
