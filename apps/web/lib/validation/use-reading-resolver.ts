'use client';

import type { FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';

import { useSchemaResolver } from './use-schema-resolver';

/**
 * `useSchemaResolver` for a form whose schema reads what is typed: an amount is a text in its
 * field, and a number once sent. The types of `@hookform/resolvers` 3 only know one shape.
 */
export function useReadingResolver<Typed extends FieldValues, Read extends FieldValues>(
  schema: z.ZodType<Read, z.ZodTypeDef, Typed>,
): Resolver<Typed, unknown, Read> {
  return useSchemaResolver(schema) as Resolver<Typed, unknown, Read>;
}
