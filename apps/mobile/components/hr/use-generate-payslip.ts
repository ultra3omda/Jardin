import { useMutation, useQueryClient } from '@tanstack/react-query';

import { haptic } from '@klasso/ui-mobile';
import { HR_KEY, generatePayslip } from '@/lib/api/hr';
import { useSendOnce } from '@/lib/api/use-send-once';
import { PAYSLIP_CHANGE } from './payslip-frame';

/** Makes the draft of a month, from the contract that was in force. */
export function useGeneratePayslip(onMade: (id: string) => void) {
  const queryClient = useQueryClient();
  const making = useMutation({
    mutationKey: PAYSLIP_CHANGE,
    mutationFn: generatePayslip,
    onSuccess: async ({ id }) => {
      haptic('success');
      await queryClient.invalidateQueries({ queryKey: HR_KEY });
      onMade(id);
    },
  });
  return { making, generate: useSendOnce(making.mutateAsync) };
}
