'use client';

import { FilterSelect } from '@/components/crud/filter-select';
import { ClassOptions } from '@/components/students/class-options';
import { FILTER_BOX } from '@/components/students/student-filters';
import { Select } from '@/components/ui/select';
import { useClasses } from '@/lib/api/classes';
import { useFeeTypes } from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { FeeOptions } from './fee-options';

/** Empty where nothing is left out. */
export interface FeeFilter {
  /** The class where the pupil is now, whatever the year of the fee. */
  classId: string;
  schoolYear: string;
  feeTypeId: string;
}

export const EVERY_FEE: FeeFilter = { classId: '', schoolYear: '', feeTypeId: '' };

interface Props {
  filter: FeeFilter;
  onChange: (changes: Partial<FeeFilter>) => void;
}

/** Keeps what is owed by one class, for one year or for one fee. */
export function FeeFilters({ filter, onChange }: Props) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tStudents = useSchoolTexts('students');
  const { data: classes = [] } = useClasses();
  const { data: fees = [] } = useFeeTypes();
  const years = [...new Set(fees.map(({ schoolYear }) => schoolYear))];
  return (
    <>
      <Select
        aria-label={tField('class')}
        value={filter.classId}
        onChange={(event) => onChange({ classId: event.target.value })}
        boxClassName={FILTER_BOX}
      >
        <option value="">{tStudents('allClasses')}</option>
        <ClassOptions classes={classes} />
      </Select>
      {years.length > 1 && (
        <FilterSelect
          label={tField('schoolYear')}
          value={filter.schoolYear}
          all={t('allYears')}
          options={Object.fromEntries(years.map((year) => [year, year]))}
          // The fee chosen before may be one of another year.
          onChange={(schoolYear) => onChange({ schoolYear, feeTypeId: '' })}
        />
      )}
      <Select
        aria-label={t('fee')}
        value={filter.feeTypeId}
        onChange={(event) => onChange({ feeTypeId: event.target.value })}
        boxClassName={FILTER_BOX}
      >
        <option value="">{t('owed.allFees')}</option>
        <FeeOptions
          fees={fees.filter((fee) => !filter.schoolYear || fee.schoolYear === filter.schoolYear)}
        />
      </Select>
    </>
  );
}
