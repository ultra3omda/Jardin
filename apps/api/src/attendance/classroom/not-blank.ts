import { Matches } from 'class-validator';

/** Refuses a text made of spaces only, which `MinLength` accepts. */
export function IsNotBlank(message: string): PropertyDecorator {
  return Matches(/\S/, { message });
}
