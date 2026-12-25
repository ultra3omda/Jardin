'use client';

import type { FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';

import { useSchemaResolver } from './use-schema-resolver';

/**
 * `useSchemaResolver` for a form that does not send what it holds: an empty line of an invoice is
 * left out. The types of `@hookform/resolvers` 3 only know one shape.
 */
export function useReadingResolver<Typed extends FieldValues, Read extends FieldValues>(
  schema: z.ZodType<Read, z.ZodTypeDef, Typed>,
): Resolver<Typed, unknown, Read> {
  return useSchemaResolver(schema) as Resolver<Typed, unknown, Read>;
}
