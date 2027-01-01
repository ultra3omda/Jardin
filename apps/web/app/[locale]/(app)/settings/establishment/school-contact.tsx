'use client';

import { changedFields, onceSaved, onlyChanged } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Form } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { EMPLOYER_KEY } from '@/lib/api/legal-files';
import {
  changeSchoolContact,
  SCHOOL_CONTACT_KEY,
  useSchoolContact,
  type SchoolContactDetails,
} from '@/lib/api/school-contact';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import { useToast } from '@/lib/ui/use-toast';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { SettingsSection } from '../_components/settings-section';

/** As long as the API accepts. */
const LONGEST = { address: 200, phone: 40, contactEmail: 254, taxId: 40 } as const;

const contactSchema = z.object({
  address: z.string().trim().max(LONGEST.address),
  phone: z.string().trim().max(LONGEST.phone),
  contactEmail: z.string().trim().email().max(LONGEST.contactEmail).or(z.literal('')),
  taxId: z.string().trim().max(LONGEST.taxId),
});
type Typed = z.infer<typeof contactSchema>;

const typedFrom = (contact: SchoolContactDetails): Typed => ({
  address: contact.address ?? '',
  phone: contact.phone ?? '',
  contactEmail: contact.contactEmail ?? '',
  taxId: contact.taxId ?? '',
});

/** What the invoices and the receipts say of the school, for the direction to fill in. */
export function SchoolContact() {
  const t = useTranslations('schoolContact');
  const { data: contact, isLoading, refetch } = useSchoolContact();
  return (
    <SettingsSection title={t('title')} intro={t('text')}>
      {contact ? (
        <ContactForm contact={contact} />
      ) : isLoading ? (
        <ContactSkeleton />
      ) : (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      )}
    </SettingsSection>
  );
}

/** The four fields that are coming, once the wait is long enough to be seen. */
function ContactSkeleton() {
  const tCommon = useTranslations('common');
  const isShown = useDelayedFlag(true);
  return (
    <div role="status" aria-busy="true" aria-label={tCommon('loadingData')} className="space-y-4">
      {isShown && (
        <>
          <Skeleton className="h-11 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </>
      )}
    </div>
  );
}

function ContactForm({ contact }: { contact: SchoolContactDetails }) {
  const t = useTranslations('schoolContact');
  const toast = useToast();
  const token = useAuthStore((s) => s.accessToken);
  const client = useQueryClient();
  // What is kept is read again while the page is open, and a colleague may have changed it.
  const [opened, setOpened] = useState(typedFrom(contact));
  const form = useForm<Typed>({
    resolver: useSchemaResolver(contactSchema),
    defaultValues: opened,
  });
  const change = useMutation({
    mutationFn: (values: Typed) =>
      changeSchoolContact(requireToken(token), onlyChanged(values, changedFields(opened, values))),
    onSuccess: (saved) => {
      client.setQueryData(SCHOOL_CONTACT_KEY, saved);
      // The employer needs the address too, and says so until it is there.
      void client.invalidateQueries({ queryKey: EMPLOYER_KEY });
    },
  });
  useUnsavedChanges(form.formState.isDirty, change.isPending);
  const send = useSendOnce(async (values: Typed) => {
    const sent = form.getValues();
    show(typedFrom(await change.mutateAsync(values)), sent);
  });

  /** What was typed while the rest was being saved stays, and is still to be saved. */
  function show(saved: Typed, sent: Typed) {
    const shown = onceSaved(saved, sent, form.getValues());
    const typedSince = changedFields(saved, shown);
    setOpened(saved);
    form.reset(saved);
    for (const field of typedSince) form.setValue(field, shown[field], { shouldDirty: true });
    if (typedSince.length === 0) toast.success(t('saved'));
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
        <TextField
          name="address"
          label={t('address')}
          placeholder={t('addressExample')}
          maxLength={LONGEST.address}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="phone" type="tel" label={t('phone')} maxLength={LONGEST.phone} />
          <TextField
            name="contactEmail"
            type="email"
            label={t('contactEmail')}
            maxLength={LONGEST.contactEmail}
          />
          <TextField name="taxId" label={t('taxId')} maxLength={LONGEST.taxId} />
        </div>
        <NotSaved what={t('notSaved')} error={change.error} />
        {/* Nothing to save until something is typed. */}
        <Button type="submit" disabled={!form.formState.isDirty} loading={change.isPending}>
          {t('save')}
        </Button>
      </form>
    </Form>
  );
}
