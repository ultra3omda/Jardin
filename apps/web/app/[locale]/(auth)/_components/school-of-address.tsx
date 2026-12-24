'use client';

import { createContext, useContext, type ReactNode } from 'react';

/** The school whose own address is open: `/t/les-jasmins/login`. */
export interface SchoolOfAddress {
  slug: string;
  /** `null` while the API does not answer. */
  name: string | null;
  logoUrl: string | null;
}

const OpenSchool = createContext<SchoolOfAddress | null>(null);

interface SchoolOfAddressProviderProps {
  school: SchoolOfAddress;
  children: ReactNode;
}

/** Tells the pages around the sign-in that they are those of a school. */
export function SchoolOfAddressProvider({ school, children }: SchoolOfAddressProviderProps) {
  return <OpenSchool.Provider value={school}>{children}</OpenSchool.Provider>;
}

/** `null` under the addresses that every school shares. */
export const useSchoolOfAddress = (): SchoolOfAddress | null => useContext(OpenSchool);

/** Leads from one of these pages to another without leaving the address of the school. */
export function useAuthPath(): (page: 'login' | 'forgot-password') => string {
  const school = useSchoolOfAddress();
  return (page) => (school ? `/t/${school.slug}/${page}` : `/${page}`);
}
