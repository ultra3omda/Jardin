'use client';

import type { ContractDraft } from '@/components/commercial/contract-draft';
import { FormField } from '@/components/crud/form-page';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface ContractFieldsProps {
  draft: ContractDraft;
  onChange: (draft: ContractDraft) => void;
}

/** The file of a signed contract and what it says, for a new school as for a known one. */
export function ContractFields({ draft, onChange }: ContractFieldsProps) {
  const textField = (name: Exclude<keyof ContractDraft, 'file'>) => ({
    value: draft[name],
    onChange: (event: { target: { value: string } }) =>
      onChange({ ...draft, [name]: event.target.value }),
  });
  return (
    <div className="space-y-4">
      <FormField label="Contrat signé (PDF)">
        <ContractFile file={draft.file} onChange={(file) => onChange({ ...draft, file })} />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField label="Date de signature">
          <Input type="date" {...textField('signedAt')} />
        </FormField>
        <FormField label="Début">
          <Input type="date" {...textField('startDate')} />
        </FormField>
        <FormField label="Fin (optionnel)">
          <Input type="date" {...textField('endDate')} />
        </FormField>
      </div>
      <FormField label="Référence (optionnel)">
        <Input {...textField('reference')} placeholder="KL-2026-0042" maxLength={64} />
      </FormField>
      <FormField label="Notes (optionnel)">
        <textarea
          {...textField('notes')}
          rows={2}
          maxLength={1000}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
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
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* A second label stands for the button: the field itself cannot be styled. */}
      <input
        // Chosen again after "Retirer", the same file must count as a change.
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
        {file ? 'Changer de fichier' : 'Choisir le fichier'}
      </label>
      <span className="min-w-0 break-all text-sm text-muted-foreground">
        {file ? file.name : 'Aucun fichier choisi'}
      </span>
      {file && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-sm font-medium text-destructive hover:underline"
        >
          Retirer
        </button>
      )}
    </div>
  );
}
