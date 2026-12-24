import 'reflect-metadata';
import { type ClassConstructor, plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { CreateTenantDto } from '../../admin/dto/create-tenant.dto';
import { OnboardingBrandDto } from '../../onboarding/dto/complete-onboarding.dto';
import { UpdateBrandingDto } from './update-branding.dto';

const COLOURS = ['primaryColor', 'primaryHover', 'secondaryColor', 'emailHeaderColor'];

/** Whether a colour is accepted in a body that is read the way the validation pipe does. */
function accepts(dto: ClassConstructor<object>, field: string, colour: unknown): boolean {
  const body = plainToInstance(dto, { [field]: colour }, { enableImplicitConversion: true });
  return !validateSync(body).some(({ property }) => property === field);
}

// Every page of the school is painted with them: one that cannot be read breaks them all.
describe.each([
  { name: 'a school opened by Klasso', dto: CreateTenantDto },
  { name: 'the first settings of a school', dto: OnboardingBrandDto },
  { name: 'the appearance of a school', dto: UpdateBrandingDto },
])('The colours of $name', ({ dto }) => {
  it.each(COLOURS)('may be six digits, or left out (%s)', (field) => {
    expect(accepts(dto, field, '#0B7375')).toBe(true);
    expect(accepts(dto, field, undefined)).toBe(true);
  });

  it.each(COLOURS)('are refused in any other form (%s)', (field) => {
    const others = ['#fff', '#0b7375ff', '0b7375', 'teal', '', null];
    expect(others.filter((colour) => accepts(dto, field, colour))).toEqual([]);
  });
});
