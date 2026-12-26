'use client';

import { useResource } from '@/lib/hooks/use-resource';

import { apiGet, apiPatch } from './http';

const CONTACT = '/api/admin/tenant/contact';

export const SCHOOL_CONTACT_KEY = ['school-contact'] as const;

/** How to reach a school, and its tax id: what its invoices and receipts say of it. */
export interface SchoolContactDetails {
  address: string | null;
  phone: string | null;
  contactEmail: string | null;
  taxId: string | null;
}

export const useSchoolContact = () =>
  useResource<SchoolContactDetails>(SCHOOL_CONTACT_KEY, (token) => apiGet(CONTACT, token));

/** What is left out stays as it is; an empty text is taken off the documents. */
export const changeSchoolContact = (
  token: string,
  changes: Partial<Record<keyof SchoolContactDetails, string>>,
): Promise<SchoolContactDetails> => apiPatch(CONTACT, token, changes);
