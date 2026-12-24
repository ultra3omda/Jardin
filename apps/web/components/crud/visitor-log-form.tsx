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
import { visitorLogSchema, type VisitorLogValues } from '@/lib/validation/security.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface VisitorLogFormProps {
  defaultValues?: Partial<VisitorLogValues>;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: VisitorLogValues) => void;
  onCancel: () => void;
}

export function VisitorLogForm({
  defaultValues,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: VisitorLogFormProps) {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<VisitorLogValues>({
    resolver: useSchemaResolver(visitorLogSchema),
    defaultValues: {
      visitorName: '',
      reason: '',
      checkInAt: '',
      checkOutAt: '',
      badgeNumber: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="visitorName"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('visitor')}</FormLabel>
              <FormControl>
                <Input placeholder={t('visitorExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tField('reason')}</FormLabel>
              <FormControl>
                <Input placeholder={t('reasonExample')} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="checkInAt"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>{t('arrival')}</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="checkOutAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('departure')}</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="badgeNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('badge')}</FormLabel>
              <FormControl>
                <Input placeholder="142" {...field} value={field.value ?? ''} />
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
