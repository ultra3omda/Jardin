import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import {
  createDirectoryUser,
  DIRECTORY_KEY,
  type DirectoryKind,
  type StaffCreateInput,
  type StaffMutationResult,
} from '@/lib/api/staff';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** 8 to 40 digits, spaces or phone punctuation, as the API takes them. */
const PHONE = /^[+0-9 ().-]{8,40}$/;

type AccountTexts = Record<'firstName' | 'lastName' | 'email' | 'phone', string>;

const NOTHING_TYPED: AccountTexts = { firstName: '', lastName: '', email: '', phone: '' };

/** The school calls the parents: they are the ones whose number it asks for. */
const hasPhone = (kind: DirectoryKind) => kind === 'parents';

function phoneProblem(phone: string): string | undefined {
  if (!phone) return i18n.t('fields.needed.phone');
  return PHONE.test(phone) ? undefined : i18n.t('fields.phoneWrong');
}

function findErrors(kind: DirectoryKind, texts: AccountTexts): Partial<AccountTexts> {
  return {
    firstName: texts.firstName ? undefined : i18n.t('fields.needed.firstName'),
    lastName: texts.lastName ? undefined : i18n.t('fields.needed.lastName'),
    email: EMAIL.test(texts.email) ? undefined : i18n.t('fields.emailWrong'),
    phone: hasPhone(kind) ? phoneProblem(texts.phone) : undefined,
  };
}

interface NewAccountSheetProps {
  kind: DirectoryKind;
  onClose: () => void;
  /** With the password to pass on, which is shown once. */
  onCreated: (created: StaffMutationResult) => void;
}

/** Opens an account of the school. */
export function NewAccountSheet({ kind, onClose, onCreated }: NewAccountSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(NOTHING_TYPED);
  const [errors, setErrors] = useState<Partial<AccountTexts>>({});
  const change = (field: keyof AccountTexts) => (text: string) =>
    setTexts((before) => ({ ...before, [field]: text }));

  const creation = useMutation({
    mutationFn: (input: StaffCreateInput) => createDirectoryUser(kind, input),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: DIRECTORY_KEY(kind) });
      onCreated(created);
    },
  });
  const send = useSendOnce(creation.mutateAsync);

  function submit() {
    const { phone, ...person } = {
      firstName: texts.firstName.trim(),
      lastName: texts.lastName.trim(),
      email: texts.email.trim(),
      phone: texts.phone.trim(),
    };
    const found = findErrors(kind, { ...person, phone });
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    send(hasPhone(kind) ? { ...person, phone } : person);
  }

  return (
    <FormSheet
      visible
      title={t(`accounts.new.${kind}`)}
      onClose={onClose}
      footer={
        <SheetButtons
          label={t('common.create')}
          onSubmit={submit}
          isSubmitting={creation.isPending}
          onClose={onClose}
        />
      }
    >
      <FormField
        label={t('fields.firstName')}
        required
        value={texts.firstName}
        onChangeText={change('firstName')}
        error={errors.firstName}
      />
      <FormField
        label={t('fields.lastName')}
        required
        value={texts.lastName}
        onChangeText={change('lastName')}
        error={errors.lastName}
      />
      <FormField
        label={t('fields.email')}
        required
        value={texts.email}
        onChangeText={change('email')}
        error={errors.email}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      {hasPhone(kind) ? (
        <FormField
          label={t('fields.phone')}
          required
          value={texts.phone}
          onChangeText={change('phone')}
          error={errors.phone}
          placeholder="+216 22 345 678"
          keyboardType="phone-pad"
        />
      ) : null}
      <Refusal error={creation.error} />
    </FormSheet>
  );
}
