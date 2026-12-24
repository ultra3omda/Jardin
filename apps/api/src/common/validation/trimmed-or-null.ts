import { Transform } from 'class-transformer';

/**
 * On an optional text: the spaces around it are not part of it, and a field that
 * a form sends back empty means "none", not an empty text.
 */
export function TrimmedOrNull(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );
}
