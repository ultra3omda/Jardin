import { changedFields } from '@ecole-saas/shared';
import { useState } from 'react';

import { ApiError } from '@/lib/api/client';
import type { TenantType, useCreateOrganization } from '@/lib/api/commercial';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';
import { codeFromName, isSchoolCode, SCHOOL_CODE_LENGTH } from './school-code';

type Texts = Record<'name' | 'code' | 'email' | 'firstName' | 'lastName', string>;

const NOTHING_TYPED: Texts = { name: '', code: '', email: '', firstName: '', lastName: '' };

const SHORTEST_NAME = 2;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The longest texts that the API takes. */
const LONGEST: Record<keyof Texts, number> = {
  name: 100,
  code: SCHOOL_CODE_LENGTH.max,
  email: 254,
  firstName: 100,
  lastName: 100,
};

const trimmed = ({ name, code, email, firstName, lastName }: Texts): Texts => ({
  name: name.trim(),
  code: code.trim(),
  email: email.trim(),
  firstName: firstName.trim(),
  lastName: lastName.trim(),
});

function findErrors({ name, code, email, firstName, lastName }: Texts): Partial<Texts> {
  return {
    name: name.length < SHORTEST_NAME ? i18n.t('setup.nameTooShort') : undefined,
    code: isSchoolCode(code) ? undefined : i18n.t('sales.create.codeWrong', SCHOOL_CODE_LENGTH),
    email: EMAIL.test(email) ? undefined : i18n.t('fields.emailWrong'),
    firstName: firstName ? undefined : i18n.t('fields.needed.firstName'),
    lastName: lastName ? undefined : i18n.t('fields.needed.lastName'),
  };
}

/** Why a code was refused, in the words of the form: the API calls it a "slug". */
function codeRefusalOf(error: Error | null): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.code === 'SLUG_TAKEN') return i18n.t('sales.create.codeTaken');
  if (error.code === 'SLUG_RESERVED') return i18n.t('sales.create.codeReserved');
  return undefined;
}

/** What the fields hold. The code follows the name until somebody writes their own. */
function useTexts() {
  const [typed, setTyped] = useState(NOTHING_TYPED);
  const [isCodeTheirs, setIsCodeTheirs] = useState(false);

  function write(field: keyof Texts, text: string) {
    if (field === 'code') setIsCodeTheirs(text !== '');
    const code = field === 'name' && !isCodeTheirs ? { code: codeFromName(text) } : {};
    setTyped((before) => ({ ...before, [field]: text, ...code }));
  }
  return { typed, write };
}

export type Creation = ReturnType<typeof useCreateOrganization>;
export type NewOrganization = ReturnType<typeof useNewOrganization>;

/** What is typed about a new school and its director, until it is sent. */
export function useNewOrganization(creation: Creation) {
  const { typed, write } = useTexts();
  const [type, setType] = useState<TenantType>('PRIMARY_SCHOOL');
  const [isEmailed, setIsEmailed] = useState(true);
  /** Nothing is called wrong before somebody has tried to send it. */
  const [isChecked, setIsChecked] = useState(false);
  const send = useSendOnce(creation.mutateAsync);

  const texts = trimmed(typed);
  const errors = findErrors(texts);
  const codeRefusal = codeRefusalOf(creation.error);
  /** Said for as long as the code is the one that was refused. */
  const refusedCode = creation.variables?.slug === texts.code ? codeRefusal : undefined;
  const shown: Partial<Texts> = isChecked ? { ...errors, code: errors.code ?? refusedCode } : {};

  function submit() {
    setIsChecked(true);
    if (Object.values(errors).some(Boolean)) return;
    send({
      name: texts.name,
      slug: texts.code,
      type,
      adminEmail: texts.email,
      adminFirstName: texts.firstName,
      adminLastName: texts.lastName,
      sendInviteEmail: isEmailed,
    });
  }

  return {
    /** What a text field needs to hold one of the values. */
    field: (field: keyof Texts) => ({
      value: typed[field],
      error: shown[field],
      maxLength: LONGEST[field],
      onChangeText: (text: string) => write(field, text),
    }),
    type,
    setType,
    isEmailed,
    setIsEmailed,
    submit,
    isUnsaved: changedFields(NOTHING_TYPED, typed).length > 0,
    isSending: creation.isPending,
    /** Why the school was not created. */
    refusal: codeRefusal ? refusedCode : creation.error?.message,
  };
}
