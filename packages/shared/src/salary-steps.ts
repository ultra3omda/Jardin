import { lastDayOfContract, type ContractEnds } from './contract-terms';

/**
 * What a contract pays, day by day: the salary it was signed for, then each change from the day it
 * takes effect. The website, the phone and the API read it with the same function.
 */
export interface SalaryStep {
  /** `2027-01-01`. */
  effectiveOn: string;
  /** In dinars, as text: `1450.500`. */
  baseSalary: string;
}

export interface DatedSalary extends ContractEnds {
  /** The salary the contract starts with. */
  baseSalary: string;
  salarySteps?: readonly SalaryStep[];
}

/** The changes that take effect before the contract ends, the oldest first. */
function stepsOf({ salarySteps = [], ...ends }: DatedSalary): SalaryStep[] {
  const last = lastDayOfContract(ends);
  return salarySteps
    .filter(({ effectiveOn }) => !last || effectiveOn <= last)
    .sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn));
}

export interface SalaryInForce {
  baseSalary: string;
  /** The day it took effect; `null` for the salary the contract started with. */
  since: string | null;
}

/** The salary of one day. */
export function salaryOn(contract: DatedSalary, day: string): SalaryInForce {
  const step = stepsOf(contract)
    .filter(({ effectiveOn }) => effectiveOn <= day)
    .at(-1);
  return step
    ? { baseSalary: step.baseSalary, since: step.effectiveOn }
    : { baseSalary: contract.baseSalary, since: null };
}

/** The first change that has not taken effect yet. */
export function nextSalary(contract: DatedSalary, day: string): SalaryStep | null {
  return stepsOf(contract).find(({ effectiveOn }) => effectiveOn > day) ?? null;
}
