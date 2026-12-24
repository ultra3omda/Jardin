'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { z } from 'zod';

import type { TextsOf } from '@/lib/i18n/texts-of';

import type { Saying } from './say';

type Texts = TextsOf<'fields.errors'>;

function tooSmall({ type, minimum, inclusive }: z.ZodTooSmallIssue, t: Texts): string {
  const min = Number(minimum);
  if (type === 'array' || type === 'set') return t('chooseSome');
  if (type === 'string') return min > 1 ? t('tooShort', { count: min }) : t('required');
  return inclusive ? t('atLeast', { min }) : t('moreThan', { min });
}

function tooBig({ type, maximum, inclusive }: z.ZodTooBigIssue, t: Texts): string {
  const max = Number(maximum);
  if (type === 'string') return t('tooLong', { count: max });
  if (type === 'array' || type === 'set') return t('chooseAtMost', { max });
  if (type !== 'number') return t('invalid');
  return inclusive ? t('atMost', { max }) : t('lessThan', { max });
}

function wrongType({ expected, received }: z.ZodInvalidTypeIssue, t: Texts): string {
  if (received === 'undefined' || received === 'null') return t('required');
  if (expected === 'integer') return t('wholeNumber');
  // Left empty, a field for numbers of the browser holds one too: « not a number ».
  return expected === 'number' ? t('number') : t('invalid');
}

/** Says what is wrong with a field, and what to do, in the language of the page. */
function sentenceFor(issue: z.ZodIssueOptionalMessage, t: Texts): string {
  switch (issue.code) {
    case z.ZodIssueCode.too_small:
      return tooSmall(issue, t);
    case z.ZodIssueCode.too_big:
      return tooBig(issue, t);
    case z.ZodIssueCode.invalid_type:
      return wrongType(issue, t);
    case z.ZodIssueCode.invalid_enum_value:
      return t('choose');
    case z.ZodIssueCode.invalid_string:
      if (issue.validation === 'email') return t('email');
      return issue.validation === 'url' ? t('link') : t('invalid');
    case z.ZodIssueCode.custom: {
      const { sentence, values } = (issue.params ?? {}) as Partial<Saying['params']>;
      return sentence ? t(sentence, values) : t('invalid');
    }
    default:
      return t('invalid');
  }
}

/** `resolver` of a form: checks it with `schema`, and explains the refusals in its language. */
export function useSchemaResolver(schema: z.ZodTypeAny): ReturnType<typeof zodResolver> {
  const t = useTranslations('fields.errors');
  return useMemo(
    () => zodResolver(schema, { errorMap: (issue) => ({ message: sentenceFor(issue, t) }) }),
    [schema, t],
  );
}
