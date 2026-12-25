'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { ClassSelect } from '@/components/attendance/class-select';
import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ModalActions } from '@/components/ui/modal';
import type { ClassGroup } from '@/lib/api/classroom';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { homeworkSchema, type HomeworkValues } from '@/lib/validation/homework.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';
import { AttachmentField } from './attachment-field';

const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

interface Choices {
  isError: boolean;
  refetch: () => void;
}

export interface HomeworkFormProps {
  defaultValues: Partial<HomeworkValues>;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  classes: Choices & { groups: ClassGroup[] };
  subjects: Choices & { options: { id: string; name: string }[] };
  /** Whether something was recorded about what is handed in: the class can no longer change. */
  isFollowed: boolean;
  onSubmit: (values: HomeworkValues) => void;
  onCancel: () => void;
}

export function HomeworkForm({
  defaultValues,
  submitLabel,
  pending,
  notSaved,
  classes,
  subjects,
  isFollowed,
  onSubmit,
  onCancel,
}: HomeworkFormProps) {
  const t = useSchoolTexts('homework');
  const tField = useTranslations('fields');
  const tCommon = useTranslations('common');
  const [isSending, setSending] = useState(false);
  const form = useForm<HomeworkValues>({
    resolver: useSchemaResolver(homeworkSchema),
    defaultValues: {
      classId: '',
      subjectId: '',
      title: '',
      instructions: '',
      dueDate: '',
      attachmentUrl: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <ClassField form={form} classes={classes} isFollowed={isFollowed} />
        <SubjectField form={form} subjects={subjects} />
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('title')}</FormLabel>
              <FormControl>
                <Input placeholder={t('titleExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="instructions"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('instructions')}</FormLabel>
              <FormControl>
                <textarea
                  rows={4}
                  className={FIELD_CLASS}
                  placeholder={t('instructionsExample')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="dueDate"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('dueDate')}</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <AttachmentField
          address={form.watch('attachmentUrl')}
          onChange={(address) => form.setValue('attachmentUrl', address, { shouldDirty: true })}
          onSending={setSending}
        />
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending || isSending}>
            {pending ? tCommon('saving') : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

function ClassField({
  form,
  classes,
  isFollowed,
}: { form: UseFormReturn<HomeworkValues> } & Pick<HomeworkFormProps, 'classes' | 'isFollowed'>) {
  const t = useSchoolTexts('homework');
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  return (
    <FormField
      control={form.control}
      name="classId"
      // Not RHF's own `disabled`: it would take the class out of the values.
      render={({ field }) => (
        <FormItem required>
          <FormLabel>{tField('class')}</FormLabel>
          <FormControl>
            <ClassSelect
              {...field}
              className={FIELD_CLASS}
              groups={classes.groups}
              noClass={tClasses('choose')}
              disabled={isFollowed}
            />
          </FormControl>
          {isFollowed && <FormDescription>{t('classFixed')}</FormDescription>}
          {classes.isError && (
            <ChoicesNotLoaded message={tClasses('notLoaded')} onRetry={classes.refetch} />
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function SubjectField({
  form,
  subjects,
}: { form: UseFormReturn<HomeworkValues> } & Pick<HomeworkFormProps, 'subjects'>) {
  const tField = useTranslations('fields');
  return (
    <FormField
      control={form.control}
      name="subjectId"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{tField('subject')}</FormLabel>
          <FormControl>
            <select className={FIELD_CLASS} {...field}>
              <option value="">{tField('noSubject')}</option>
              {subjects.options.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </FormControl>
          {subjects.isError && (
            <ChoicesNotLoaded message={tField('subjectsNotLoaded')} onRetry={subjects.refetch} />
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
