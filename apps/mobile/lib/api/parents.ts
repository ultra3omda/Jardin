import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createDirectoryUser, DIRECTORY_KEY, type StaffMutationResult } from './staff';

export interface CreateParentInput {
  firstName: string;
  lastName: string;
  email: string;
  /** Required by the mobile form (optional at the API layer). */
  phone: string;
}

/** Mirror of the API's StaffUserResponseDto — tempPassword is shown ONCE. */
export interface CreatedParent extends StaffMutationResult {
  phone?: string | null;
}

/**
 * Create a parent account (SCHOOL_ADMIN). The API mints a temp password
 * returned once in the response — surface it to the admin so they can hand
 * it to the parent. Refreshes the parents list, shared by the pickers and the
 * directory screen (`useDirectory('parents')`).
 */
export function useCreateParent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateParentInput): Promise<CreatedParent> =>
      createDirectoryUser('parents', input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: DIRECTORY_KEY('parents') });
    },
  });
}
