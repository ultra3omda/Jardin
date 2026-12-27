'use client';

import { useSearchParams } from 'next/navigation';

/** The parameter of the address that opens a page on one class. */
const CLASS_PARAM = 'class';

/** The address of a page, opened on one class: « /absences?class=… ». */
export const onClass = (page: string, classId: string): string =>
  `${page}?${new URLSearchParams({ [CLASS_PARAM]: classId }).toString()}`;

/** The class the address asks for, if it is one of those the person may choose. */
export function useAskedClass(classes: readonly { id: string }[]): string | undefined {
  const asked = useSearchParams()?.get(CLASS_PARAM);
  return classes.find(({ id }) => id === asked)?.id;
}
