import { describe, expect, it } from 'vitest';

import {
  compactNumber,
  isCnssNumber,
  isCnssOperationCode,
  isIdCardNumber,
  isRib,
  missingFromEmployeeFile,
  missingFromEmployer,
} from './legal-files';

/** 99 is the code of no bank: the key alone is worked out as banks do. */
const ACCOUNT = '990010000000000001';
const withKey = (account: string): string => {
  const rest = Number((BigInt(account) * BigInt(100)) % BigInt(97));
  return `${account}${String(97 - rest).padStart(2, '0')}`;
};
const RIB = withKey(ACCOUNT);

describe('a number as it is kept', () => {
  it('has neither the spaces nor the marks it was typed with', () => {
    expect(compactNumber(' 12 345-678/90 ')).toBe('1234567890');
    expect(compactNumber('x\u00a0123.456')).toBe('X123456');
  });

  it('is the same from an Arabic keyboard', () => {
    expect(compactNumber('\u200f٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
    expect(compactNumber('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789');
  });
});

describe('an account number', () => {
  it('has twenty digits that divide by 97', () => {
    expect(isRib(RIB)).toBe(true);
    expect(isRib(RIB.slice(1))).toBe(false);
    expect(isRib(`${RIB}0`)).toBe(false);
    expect(isRib(`TN59${RIB}`)).toBe(false);
  });

  it('is refused for any wrong digit, and for two that changed places', () => {
    for (let at = 0; at < RIB.length; at += 1) {
      const wrong = `${RIB.slice(0, at)}${(Number(RIB[at]) + 1) % 10}${RIB.slice(at + 1)}`;
      expect(isRib(wrong), wrong).toBe(false);
    }
    expect(isRib(`09${RIB.slice(2)}`)).toBe(false);
  });
});

it('reads an identity card, and the papers of somebody from abroad', () => {
  expect(isIdCardNumber('01234567')).toBe(true);
  expect(isIdCardNumber('AB123456')).toBe(true);
  expect(isIdCardNumber('1234')).toBe(false);
  expect(isIdCardNumber('01 234 567')).toBe(false);
});

it('reads a number of the CNSS with its key or without it', () => {
  expect(isCnssNumber('12345678')).toBe(true);
  expect(isCnssNumber('1234567890')).toBe(true);
  expect(isCnssNumber('123456789')).toBe(false);
  expect(isCnssOperationCode('0000')).toBe(true);
  expect(isCnssOperationCode('12345')).toBe(false);
});

describe('what is missing', () => {
  const file = {
    idCardNumber: '01234567',
    cnssNumber: '1234567890',
    hireDate: '2025-09-01',
    jobTitle: 'Enseignante',
    category: 'Catégorie 5',
    paymentMode: 'CASH',
  };

  it('is everything of a person nobody wrote about', () => {
    expect(missingFromEmployeeFile({})).toEqual([
      'idCardNumber',
      'cnssNumber',
      'hireDate',
      'jobTitle',
      'category',
      'paymentMode',
    ]);
  });

  it('asks for an account only when the salary is transferred', () => {
    expect(missingFromEmployeeFile(file)).toEqual([]);
    expect(missingFromEmployeeFile({ ...file, paymentMode: 'TRANSFER' })).toEqual(['rib']);
    expect(missingFromEmployeeFile({ ...file, paymentMode: 'TRANSFER', rib: RIB })).toEqual([]);
  });

  it('takes « no » and a rate of zero for answers of the employer', () => {
    const employer = {
      legalName: 'Société El Amal',
      address: 'Sfax',
      cnssNumber: '12345678',
      workAccidentRate: 0,
      weeklyHours: 40,
      owesTrainingTax: false,
      owesHousingFund: false,
    };
    expect(missingFromEmployer(employer)).toEqual([]);
    expect(missingFromEmployer({ ...employer, owesTrainingTax: null, address: '' })).toEqual([
      'address',
      'owesTrainingTax',
    ]);
  });
});
