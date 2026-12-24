'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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

export interface AddStopDialogProps {
  /** The line that gets the stop; `null` while nothing is asked. */
  route: BusRoute | null;
  onClose: () => void;
}

/** Adds a stop at the end of a bus line. */
export function AddStopDialog({ route, onClose }: AddStopDialogProps) {
  return (
    <Modal open={route !== null} title={`Ajouter un arrêt à « ${route?.name} »`} onClose={onClose}>
      {route && <AddStopForm route={route} onClose={onClose} />}
    </Modal>
  );
}

function AddStopForm({ route, onClose }: { route: BusRoute; onClose: () => void }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  const toast = useToast();

  const form = useForm<BusStopValues>({
    resolver: zodResolver(busStopSchema),
    defaultValues: { name: '', pickupTime: '' },
  });
  // Not the number of stops: one of them may have been removed.
  const order = (route.stops.at(-1)?.order ?? -1) + 1;
  const addition = useMutation({
    mutationFn: ({ name, pickupTime }: BusStopValues) =>
      addBusStop(requireToken(accessToken), route.id, {
        name,
        order,
        pickupTime: pickupTime || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROUTES_KEY });
      toast.success('Arrêt ajouté.');
      onClose();
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((values) => addition.mutate(values))} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Nom de l&apos;arrêt</FormLabel>
              <FormControl>
                <Input placeholder="Ariana Centre" {...field} />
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
              <FormLabel>Heure de passage</FormLabel>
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
            Annuler
          </Button>
          <Button type="submit" disabled={addition.isPending}>
            {addition.isPending ? 'En cours…' : 'Ajouter'}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
