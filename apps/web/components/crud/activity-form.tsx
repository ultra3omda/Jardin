'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { ClassSelect } from '@/components/attendance/class-select';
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
import {
  activitySchema,
  CATEGORIES,
  type ActivityValues,
} from '@/lib/validation/activities.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface ActivityFormProps {
  defaultValues?: Partial<ActivityValues>;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  /** Teachers/staff selectable as the activity's responsible (animateur). */
  responsibleOptions?: { id: string; name: string }[];
  /** Classes selectable to auto-derive participants from attendance. */
  classGroups?: ClassGroup[];
  onSubmit: (values: ActivityValues) => void;
  onCancel: () => void;
}

export function ActivityForm({
  defaultValues,
  submitLabel,
  pending,
  notSaved,
  responsibleOptions = [],
  classGroups = [],
  onSubmit,
  onCancel,
}: ActivityFormProps) {
  const t = useSchoolTexts('activities');
  const tClasses = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<ActivityValues>({
    resolver: useSchemaResolver(activitySchema),
    defaultValues: {
      name: '',
      category: 'OTHER',
      description: '',
      scheduledAt: '',
      durationMin: '',
      location: '',
      responsibleUserId: '',
      classId: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('name')}</FormLabel>
              <FormControl>
                <Input placeholder={t('nameExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('category')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`categories.${c}`)}
                    </option>
                  ))}
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('description')}</FormLabel>
              <FormControl>
                <Input placeholder={t('descriptionExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="scheduledAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('dateAndTime')}</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="durationMin"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('duration')}</FormLabel>
              <FormControl>
                <Input type="number" min={1} max={1440} placeholder="60" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('place')}</FormLabel>
              <FormControl>
                <Input placeholder={t('placeExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="responsibleUserId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('responsible')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field}>
                  <option value="">{t('nobodyYet')}</option>
                  {responsibleOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="classId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('class')}</FormLabel>
              <FormControl>
                <ClassSelect
                  {...field}
                  className={SELECT_CLASS}
                  groups={classGroups}
                  noClass={tClasses('none')}
                />
              </FormControl>
              <FormDescription>{t('classHint')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tCommon('saving') : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
