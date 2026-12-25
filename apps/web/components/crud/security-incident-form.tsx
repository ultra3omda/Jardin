'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import {
  securityIncidentSchema,
  INCIDENT_TYPES,
  SEVERITIES,
  type SecurityIncidentValues,
} from '@/lib/validation/security.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface SecurityIncidentFormProps {
  defaultValues?: Partial<SecurityIncidentValues>;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: SecurityIncidentValues) => void;
  onCancel: () => void;
}

export function SecurityIncidentForm({
  defaultValues,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: SecurityIncidentFormProps) {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<SecurityIncidentValues>({
    resolver: useSchemaResolver(securityIncidentSchema),
    defaultValues: {
      type: 'INTRUSION',
      severity: 'LOW',
      location: '',
      occurredAt: '',
      description: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('type')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field} value={field.value ?? 'INTRUSION'}>
                  {INCIDENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`types.${type}`)}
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
          name="severity"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('severity')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field} value={field.value ?? 'LOW'}>
                  {SEVERITIES.map((severity) => (
                    <option key={severity} value={severity}>
                      {t(`severities.${severity}`)}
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
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('place')}</FormLabel>
              <FormControl>
                <Input placeholder={t('placeExample')} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="occurredAt"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('dateAndTime')}</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('description')}</FormLabel>
              <FormControl>
                <Input placeholder={t('descriptionExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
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
