'use client';
import type * as React from 'react';

import { useTranslations } from 'next-intl';
import { Fragment, cloneElement, isValidElement, useId } from 'react';
import type { InputHTMLAttributes, ReactElement, ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { RequiredMark } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { bringIntoView } from '@/lib/ui/bring-into-view';

interface FormPageProps {
  title?: string;
  description?: string;
  onSubmit: (e: React.FormEvent) => void;
  submitting?: boolean;
  error?: string | null;
  submitLabel?: string;
  cancelHref?: string;
  onCancel?: () => void;
  children: ReactNode;
}

/** Gabarit de formulaire : header + sections + erreur + footer d'actions collant. */
export function FormPage({
  title,
  description,
  onSubmit,
  submitting = false,
  error,
  submitLabel,
  cancelHref,
  onCancel,
  children,
}: FormPageProps) {
  const t = useTranslations('common');
  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      {title ? <PageHeader title={title} description={description} /> : null}

      <div className="space-y-5 rounded-lg border bg-card p-6">{children}</div>

      {/* `scroll-mb-28` leaves room for the bar below, drawn over the end of the page. */}
      {error ? (
        <p ref={bringIntoView} role="alert" className="scroll-mb-28 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="sticky bottom-0 -mx-1 flex items-center justify-end gap-3 border-t border-border bg-paper-50/90 px-2 py-3 backdrop-blur">
        {cancelHref ? (
          <Link href={cancelHref as never} className="text-sm font-medium text-muted-foreground hover:underline">
            {t('cancel')}
          </Link>
        ) : onCancel ? (
          <button type="button" onClick={onCancel} className="text-sm font-medium text-muted-foreground hover:underline">
            {t('cancel')}
          </button>
        ) : null}
        <Button type="submit" disabled={submitting}>
          {submitting ? t('pleaseWait') : (submitLabel ?? t('save'))}
        </Button>
      </div>
    </form>
  );
}

/** Section de formulaire (légende + champs). */
export function FormSection({ legend, optional, children }: { legend: string; optional?: boolean; children: ReactNode }) {
  const t = useTranslations('common');
  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-semibold text-navy-900">
        {legend}
        {optional ? <span className="ms-1 text-xs font-normal text-muted-foreground">{t('optional')}</span> : null}
      </legend>
      {children}
    </fieldset>
  );
}

interface FormFieldProps {
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  /** Read from the control itself; only needed when there are several. */
  required?: boolean;
  children: ReactNode;
}

type ControlProps = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'required' | 'aria-describedby' | 'aria-invalid'
>;

const NATIVE_CONTROLS = ['input', 'select', 'textarea'];

/** The control the label belongs to, or null when the field holds something else. */
function singleControl(children: ReactNode): ReactElement<ControlProps> | null {
  if (!isValidElement<ControlProps>(children) || children.type === Fragment) return null;
  const isControl = typeof children.type !== 'string' || NATIVE_CONTROLS.includes(children.type);
  return isControl ? children : null;
}

function joinIds(...ids: (string | false | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(' ') || undefined;
}

/**
 * Labelled field: label, control, hint and error, tied together.
 *
 * With a single control (`<input>`, `<select>`, `<Input>`, `<StudentPicker>`…), the label names
 * it, the hint and the error describe it, and `required` on it adds the marker. With several
 * controls, or one that already sits in its own `<label>`, the label names the group and each
 * control keeps its own name.
 */
export function FormField({ label, hint, error, required, children }: FormFieldProps) {
  const id = useId();
  const [labelId, hintId, errorId] = [`${id}-label`, `${id}-hint`, `${id}-error`];
  const control = singleControl(children);
  const controlId = control?.props.id ?? id;
  const describedBy = joinIds(
    control?.props['aria-describedby'],
    Boolean(hint) && hintId,
    Boolean(error) && errorId,
  );
  const group = { role: 'group', 'aria-labelledby': labelId, 'aria-describedby': describedBy };

  return (
    <div {...(control ? {} : group)}>
      <div className="mb-1 text-sm font-medium">
        {control ? <label htmlFor={controlId}>{label}</label> : <span id={labelId}>{label}</span>}
        {(required ?? control?.props.required) ? <RequiredMark /> : null}
      </div>
      {control
        ? cloneElement(control, {
            id: controlId,
            'aria-describedby': describedBy,
            'aria-invalid': error ? true : control.props['aria-invalid'],
          })
        : children}
      {hint ? (
        <p id={hintId} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
