'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { HR_KEY } from '@/lib/api/hr';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface Saving<Values> {
  save: (token: string, values: Values) => Promise<unknown>;
  /** Said once it is done: "Contrat enregistré." */
  done: (values: Values) => string;
  /** Said above the buttons when it is not, before the reason. */
  notDone: string;
  onClose: () => void;
}

/** What the form of a contract needs to send what was typed, once, and say how it went. */
export function useContractSaving<Values>({ save, done, notDone, onClose }: Saving<Values>) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const saving = useMutation({
    mutationFn: (values: Values) => save(requireToken(token), values),
    onSuccess: async (_answer, values) => {
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      toast.success(done(values));
      onClose();
    },
  });
  return {
    pending: saving.isPending,
    notSaved: <NotSaved what={notDone} error={saving.error} />,
    onSubmit: useSendOnce(saving.mutateAsync),
    onCancel: onClose,
  };
}
