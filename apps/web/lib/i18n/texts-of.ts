import type { Messages, NamespaceKeys, NestedKeyOf, useTranslations } from 'next-intl';

/** What `useTranslations('students')` returns, for a function that is given these texts. */
export type TextsOf<Part extends NamespaceKeys<Messages, NestedKeyOf<Messages>>> = ReturnType<
  typeof useTranslations<Part>
>;
