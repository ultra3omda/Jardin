import { applyDecorators } from '@nestjs/common';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsBoolean } from 'class-validator';

/**
 * A true or false in the body of a request.
 *
 * The validation pipe converts values to the declared type, and any text but an
 * empty one converts to true: "false" would close nothing and reopen an account.
 * This keeps the value as it was sent, so that only a real boolean is accepted.
 */
export function IsJsonBoolean(): PropertyDecorator {
  return applyDecorators(
    Transform(({ obj, key }: TransformFnParams): unknown => (obj as Record<string, unknown>)[key]),
    IsBoolean(),
  );
}
