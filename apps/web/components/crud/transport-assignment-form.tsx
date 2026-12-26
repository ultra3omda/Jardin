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
import { Select } from '@/components/ui/select';
import {
  transportAssignmentSchema,
  DIRECTIONS,
  type TransportAssignmentValues,
} from '@/lib/validation/transport.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';
import type { BusRoute } from '@/lib/api/transport';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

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
                <Select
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
                </Select>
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
                <Select {...field} value={field.value ?? ''} disabled={stops.length === 0}>
                  <option value="">{t('withoutStop')}</option>
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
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
                <Select {...field} value={field.value ?? 'BOTH'}>
                  {DIRECTIONS.map((direction) => (
                    <option key={direction} value={direction}>
                      {t(`journeys.${direction}`)}
                    </option>
                  ))}
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
