'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { TEXTAREA_CLASS } from '@/components/crud/field-class';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { HR_KEY } from '@/lib/api/hr';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import { reasonSchema, type ReasonValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  title: string;
  /** What changes, and who will read the reason. */
  description: string;
  /** Name of the field: "Motif du refus". */
  label: string;
  confirmLabel: string;
  act: (token: string, reason: string) => Promise<unknown>;
  /** Said once it is done: "Congé refusé." */
  done: string;
  /** Said when it is not, before the reason of the failure. */
  notDone: string;
  onClose: () => void;
}

/** Asks for the reason of a decision that an employee will read, then acts. */
export function ReasonDialog({
  title,
  description,
  label,
  confirmLabel,
  act,
  done,
  notDone,
  onClose,
}: Props) {
  const tCommon = useTranslations('common');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const form = useForm<ReasonValues>({
    resolver: useSchemaResolver(reasonSchema),
    defaultValues: { reason: '' },
  });
  const action = useMutation({
    mutationFn: ({ reason }: ReasonValues) => act(requireToken(token), reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      toast.success(done);
      onClose();
    },
  });
  const send = useSendOnce(action.mutateAsync);

  return (
    <Modal
      open
      title={title}
      description={description}
      onClose={onClose}
      dismissible={false}
      isBusy={action.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <textarea rows={3} className={TEXTAREA_CLASS} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <NotSaved what={notDone} error={action.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={action.isPending}>
              {tCommon('back')}
            </Button>
            <Button type="submit" variant="destructive" disabled={action.isPending}>
              {action.isPending ? tCommon('pleaseWait') : confirmLabel}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
