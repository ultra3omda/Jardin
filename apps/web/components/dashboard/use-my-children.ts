'use client';

import { getMyChildren, type MyChild } from '@/lib/api/students';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

/** The children linked to the account of the parent who is signed in. */
export function useMyChildren(isParent: boolean): UseResourceResult<MyChild[]> {
  return useResource(['students', 'my-children'], getMyChildren, { enabled: isParent });
}
