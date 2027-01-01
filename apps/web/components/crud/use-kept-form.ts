'use client';

import { changedFields, onceSaved } from '@ecole-saas/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from 'react-hook-form';
import type { z } from 'zod';

import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { useSendOnce } from './use-send-once';

interface Options<Values> {
  schema: z.ZodTypeAny;
  /** What is kept, as the form shows it. Only read when the form opens. */
  kept: Values;
  /** Sends the fields that were changed, and gives back what is kept from then on. */
  save: (values: Values, changed: (keyof Values)[]) => Promise<Values>;
  /** Once everything typed is saved. */
  onSaved: () => void;
}

interface KeptForm<Values extends FieldValues> {
  form: UseFormReturn<Values>;
  onSubmit: () => void;
  isSaving: boolean;
  error: unknown;
}

/**
 * A form that stays on the page after it is saved, such as a setting or a file. It sends only what
 * was changed since it was last saved: a colleague may have written the rest in the meantime. What
 * is typed while an answer is awaited stays, and is still to be saved.
 */
export function useKeptForm<Values extends FieldValues>({
  schema,
  kept,
  save,
  onSaved,
}: Options<Values>): KeptForm<Values> {
  const [opened, setOpened] = useState(kept);
  const form = useForm<Values>({
    resolver: useSchemaResolver(schema),
    defaultValues: opened as DefaultValues<Values>,
  });
  const change = useMutation({
    mutationFn: (values: Values) => save(values, changedFields(opened, values)),
  });
  useUnsavedChanges(form.formState.isDirty, change.isPending);

  const send = useSendOnce(async (values: Values) => {
    const sent = form.getValues();
    const saved = await change.mutateAsync(values);
    const shown = onceSaved(saved, sent, form.getValues());
    const typedSince = changedFields(saved, shown);
    setOpened(saved);
    form.reset(saved);
    for (const field of typedSince) {
      form.setValue(field as Path<Values>, shown[field], { shouldDirty: true });
    }
    if (typedSince.length === 0) onSaved();
  });

  return {
    form,
    onSubmit: form.handleSubmit(send) as () => void,
    isSaving: change.isPending,
    error: change.error,
  };
}
