'use client';

import type { FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';

import { useSchemaResolver } from './use-schema-resolver';

/**
 * `useSchemaResolver`, for a form that holds texts and sends amounts. `@hookform/resolvers` 3
 * gives back what the schema reads, but its types say that nothing was changed.
 */
export const useFeeResolver = <Typed extends FieldValues, Read extends FieldValues>(
  schema: z.ZodType<Read, z.ZodTypeDef, Typed>,
): Resolver<Typed, unknown, Read> => useSchemaResolver(schema) as Resolver<Typed, unknown, Read>;
