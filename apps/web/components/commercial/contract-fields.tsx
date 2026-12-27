'use client';

import { useTranslations } from 'next-intl';

import type { ContractDraft } from '@/components/commercial/contract-draft';
import { FormField } from '@/components/crud/form-page';
import { Button, buttonVariants } from '@/components/ui/button';
import { TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface ContractFieldsProps {
  draft: ContractDraft;
  onChange: (draft: ContractDraft) => void;
}

/** The file of a signed contract and what it says, for a new school as for a known one. */
export function ContractFields({ draft, onChange }: ContractFieldsProps) {
  const t = useTranslations('sales.contract');
  const tFields = useTranslations('fields');
  const textField = (name: Exclude<keyof ContractDraft, 'file'>) => ({
    value: draft[name],
    onChange: (event: { target: { value: string } }) =>
      onChange({ ...draft, [name]: event.target.value }),
  });
  return (
    <div className="space-y-4">
      <FormField label={t('signedPdf')}>
        <ContractFile file={draft.file} onChange={(file) => onChange({ ...draft, file })} />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField label={t('signedOn')}>
          <Input type="date" {...textField('signedAt')} />
        </FormField>
        <FormField label={tFields('start')}>
          <Input type="date" {...textField('startDate')} />
        </FormField>
        <FormField label={t('end')}>
          <Input type="date" {...textField('endDate')} />
        </FormField>
      </div>
      <FormField label={t('reference')}>
        <Input {...textField('reference')} maxLength={64} />
      </FormField>
      <FormField label={t('notes')}>
        <textarea {...textField('notes')} rows={2} maxLength={1000} className={TEXTAREA_CLASS} />
      </FormField>
    </div>
  );
}

interface ContractFileProps {
  file: File | null;
  onChange: (file: File | null) => void;
  /** Given by `FormField`, to tie its label to the field. */
  id?: string;
}

function ContractFile({ file, onChange, id }: ContractFileProps) {
  const t = useTranslations('sales.contract');
  const tCommon = useTranslations('common');
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* A second label stands for the button: the field itself cannot be styled. */}
      <input
        // Chosen again after it was removed, the same file must count as a change.
        key={file ? 'chosen' : 'empty'}
        id={id}
        type="file"
        accept="application/pdf"
        className="peer sr-only"
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      <label
        htmlFor={id}
        className={cn(
          buttonVariants({ variant: 'outline' }),
          'cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2',
        )}
      >
        {t(file ? 'changeFile' : 'chooseFile')}
      </label>
      <span className="min-w-0 break-all text-sm text-muted-foreground">
        {file ? <bdi>{file.name}</bdi> : t('noFile')}
      </span>
      {file && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-negative"
          onClick={() => onChange(null)}
        >
          {tCommon('remove')}
        </Button>
      )}
    </div>
  );
}
