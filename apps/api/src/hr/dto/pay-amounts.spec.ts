import 'reflect-metadata';
import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import {
  CreateEmploymentContractDto,
  UpdateEmploymentContractDto,
} from './employment-contract.dto';
import { AddPayslipComponentDto } from './payslip.dto';

/** Whether an amount is accepted in a body that is read the way the validation pipe does. */
function accepts(dto: ClassConstructor<object>, field: string, amount: unknown): boolean {
  const body = plainToInstance(dto, { [field]: amount }, { enableImplicitConversion: true });
  return !validateSync(body).some(({ property }) => property === field);
}

describe.each([
  { name: 'the salary of a new contract', dto: CreateEmploymentContractDto, field: 'baseSalary' },
  { name: 'a salary that is corrected', dto: UpdateEmploymentContractDto, field: 'baseSalary' },
  { name: 'a line of a payslip', dto: AddPayslipComponentDto, field: 'amount' },
])('$name', ({ dto, field }) => {
  it.each([0, 0.001, 299.501, 900, 1450.75, 9_999_999])('may be %s', (amount) => {
    expect(accepts(dto, field, amount)).toBe(true);
  });

  it.each([null, '', '  ', false, true, '900', '1450,750'])('is not guessed from %j', (sent) => {
    expect(accepts(dto, field, sent)).toBe(false);
  });

  it.each([-0.001, 1450.7505, 1e-7, 9_999_999.001])('is refused at %s', (amount) => {
    expect(accepts(dto, field, amount)).toBe(false);
  });
});

it('may only be left out of a contract that is corrected', () => {
  expect(accepts(UpdateEmploymentContractDto, 'baseSalary', undefined)).toBe(true);
  expect(accepts(CreateEmploymentContractDto, 'baseSalary', undefined)).toBe(false);
});
