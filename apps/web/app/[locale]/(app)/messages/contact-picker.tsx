'use client';

import { whose } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { forwardRef, useState } from 'react';

import { Combobox, type ComboboxFieldProps } from '@/components/pickers/combobox';
import { CONTACTS_KEY, listContacts, type Contact } from '@/lib/api/messaging';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { fullName, roleName } from '@/lib/messaging/conversation';

interface Props extends ComboboxFieldProps {
  value: Contact | null;
  onChange: (contact: Contact | null) => void;
}

/** What tells namesakes apart: « Parent de Lina Ben Ali », « Enseignant, CP-A », « Direction ». */
function useDescription(): (contact: Contact) => string {
  const t = useTranslations('conversations');
  const tFields = useSchoolTexts('fields');
  const { list } = useFormats();
  return (contact) =>
    contact.role === 'PARENT' && contact.about.length > 0
      ? t('parentOf', whose(list(contact.about)))
      : list([roleName(contact, tFields), ...contact.about]);
}

/** Somebody one may write to. The school searches: a list of families is too long to load. */
export const ContactPicker = forwardRef<HTMLButtonElement, Props>(function ContactPicker(
  { value, onChange, ...field },
  ref,
) {
  const t = useTranslations('conversations');
  const tCommon = useTranslations('common');
  const describe = useDescription();
  const contacts = usePagedList(CONTACTS_KEY, listContacts);
  const [open, setOpen] = useState(false);
  const typed = contacts.typed.trim();

  function messageInsteadOfResults(): string | undefined {
    if (contacts.isError) return t('peopleNotLoaded');
    // The results of the letters before are not offered: Enter would choose the wrong person.
    if (contacts.isLoading || contacts.isStale || typed !== contacts.search) {
      return tCommon('searching');
    }
    if (contacts.total > 0) return undefined;
    return typed ? t('nobodyNamed', { text: typed }) : t('nobodyYet');
  }

  return (
    <Combobox
      {...field}
      ref={ref}
      value={value?.userId ?? ''}
      onChange={(id) => onChange(contacts.items.find(({ userId }) => userId === id) ?? null)}
      valueLabel={value ? fullName(value) : ''}
      placeholder={t('choosePerson')}
      open={open}
      onOpenChange={setOpen}
      list={{
        search: contacts.typed,
        onSearchChange: contacts.onType,
        searchLabel: t('searchPerson'),
        options: contacts.items.map((contact) => ({
          value: contact.userId,
          label: fullName(contact),
          hint: describe(contact),
        })),
        message: messageInsteadOfResults(),
        onRetry: contacts.isError ? contacts.refetch : undefined,
      }}
    />
  );
});
