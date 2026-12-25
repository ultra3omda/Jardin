'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { StudentPicker } from '@/components/pickers/student-picker';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import {
  transportAssignmentSchema,
  DIRECTIONS,
  type TransportAssignmentValues,
} from '@/lib/validation/transport.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';
import type { BusRoute } from '@/lib/api/transport';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface TransportAssignmentFormProps {
  routes: BusRoute[];
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: TransportAssignmentValues) => void;
  onCancel: () => void;
}

export function TransportAssignmentForm({
  routes,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: TransportAssignmentFormProps) {
  const t = useTranslations('transport');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const form = useForm<TransportAssignmentValues>({
    resolver: useSchemaResolver(transportAssignmentSchema),
    defaultValues: { studentId: '', routeId: '', stopId: '', direction: 'BOTH' },
  });

  const selectedRouteId = form.watch('routeId');
  const stops = routes.find((r) => r.id === selectedRouteId)?.stops ?? [];

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="studentId"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('student')}</FormLabel>
              <FormControl>
                <StudentPicker value={field.value ?? ''} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="routeId"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('line')}</FormLabel>
              <FormControl>
                <select
                  className={SELECT_CLASS}
                  {...field}
                  value={field.value ?? ''}
                  onChange={(event) => {
                    field.onChange(event);
                    // The stops of the former line are not on this one.
                    form.setValue('stopId', '');
                  }}
                >
                  <option value="">{tCommon('choose')}</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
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
          name="stopId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('stop')}</FormLabel>
              <FormControl>
                <select
                  className={SELECT_CLASS}
                  {...field}
                  value={field.value ?? ''}
                  disabled={stops.length === 0}
                >
                  <option value="">{t('withoutStop')}</option>
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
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
          name="direction"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('journey')}</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field} value={field.value ?? 'BOTH'}>
                  {DIRECTIONS.map((direction) => (
                    <option key={direction} value={direction}>
                      {t(`journeys.${direction}`)}
                    </option>
                  ))}
                </select>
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
