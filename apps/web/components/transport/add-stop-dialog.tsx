'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { addBusStop, ROUTES_KEY, type BusRoute } from '@/lib/api/transport';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import { busStopSchema, type BusStopValues } from '@/lib/validation/transport.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface AddStopDialogProps {
  /** The line that gets the stop. */
  route: BusRoute;
  onClose: () => void;
}

/** Adds a stop at the end of a bus line. */
export function AddStopDialog({ route, onClose }: AddStopDialogProps) {
  const t = useTranslations('transport');
  const addition = useStopAddition(route, onClose);
  return (
    <Modal
      open
      title={t('addStopTo', { line: route.name })}
      onClose={onClose}
      isBusy={addition.isPending}
    >
      <AddStopForm addition={addition} onClose={onClose} />
    </Modal>
  );
}

function useStopAddition(route: BusRoute, onAdded: () => void) {
  const t = useTranslations('transport');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  // Not the number of stops: one of them may have been removed.
  const order = (route.stops.at(-1)?.order ?? -1) + 1;
  return useMutation({
    mutationFn: ({ name, pickupTime }: BusStopValues) =>
      addBusStop(requireToken(accessToken), route.id, {
        name,
        order,
        pickupTime: pickupTime || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROUTES_KEY });
      toast.success(t('stopAdded'));
      onAdded();
    },
  });
}

interface AddStopFormProps {
  /** Owned by the window, which stays open until it is answered. */
  addition: ReturnType<typeof useStopAddition>;
  onClose: () => void;
}

function AddStopForm({ addition, onClose }: AddStopFormProps) {
  const t = useTranslations('transport');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const form = useForm<BusStopValues>({
    resolver: useSchemaResolver(busStopSchema),
    defaultValues: { name: '', pickupTime: '' },
  });

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => addition.mutate(values))}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('stopName')}</FormLabel>
              <FormControl>
                <Input placeholder={t('stopNameExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="pickupTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('stopTime')}</FormLabel>
              <FormControl>
                <Input type="time" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {addition.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(addition.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={addition.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={addition.isPending}>
            {tCommon(addition.isPending ? 'adding' : 'add')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
