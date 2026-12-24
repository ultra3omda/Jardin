'use client';

import { forwardRef, useState } from 'react';

import { Combobox, type ComboboxFieldProps } from '@/components/pickers/combobox';
import { CONTACTS_KEY, listContacts, type Contact } from '@/lib/api/messaging';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { describeContact, fullName } from '@/lib/messaging/conversation';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

interface Props extends ComboboxFieldProps {
  value: Contact | null;
  onChange: (contact: Contact | null) => void;
}

/** Somebody one may write to. The school searches: a list of families is too long to load. */
export const ContactPicker = forwardRef<HTMLButtonElement, Props>(function ContactPicker(
  { value, onChange, ...field },
  ref,
) {
  const terms = useSchoolTerms();
  const contacts = usePagedList(CONTACTS_KEY, listContacts);
  const [open, setOpen] = useState(false);
  const typed = contacts.typed.trim();

  function messageInsteadOfResults(): string | undefined {
    if (contacts.isError) return 'Impossible de charger les personnes.';
    // The results of the letters before are not offered: Enter would choose the wrong person.
    if (contacts.isLoading || contacts.isStale || typed !== contacts.search) return 'Recherche…';
    if (contacts.total > 0) return undefined;
    return typed
      ? `Personne ne correspond à « ${typed} ».`
      : "Il n'y a encore personne à qui écrire.";
  }

  return (
    <Combobox
      {...field}
      ref={ref}
      value={value?.userId ?? ''}
      onChange={(id) => onChange(contacts.items.find(({ userId }) => userId === id) ?? null)}
      valueLabel={value ? fullName(value) : ''}
      placeholder="Choisir une personne…"
      open={open}
      onOpenChange={setOpen}
      list={{
        search: contacts.typed,
        onSearchChange: contacts.onType,
        searchLabel: 'Rechercher une personne',
        options: contacts.items.map((contact) => ({
          value: contact.userId,
          label: fullName(contact),
          hint: describeContact(contact, terms),
        })),
        message: messageInsteadOfResults(),
        onRetry: contacts.isError ? contacts.refetch : undefined,
      }}
    />
  );
});
