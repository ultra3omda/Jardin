'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import type { Meal } from '@/lib/api/canteen-reservation';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { PupilDiet } from './pupil-diet';

/** A child, with their meal of the day when there is one. */
export interface MealRow {
  studentId: string;
  name: string;
  className: string | null;
  meal?: Meal;
}

/** Less room at the sides on a phone, where the three columns must fit. */
const CELL = 'px-3 py-2.5 sm:px-4';

export interface MealsTableProps {
  rows: MealRow[];
  /** While a booking or a cancellation is under way. */
  isBusy: boolean;
  onReserve: (studentId: string) => void;
  onCancel: (meal: Meal) => void;
}

export function MealsTable({ rows, isBusy, onReserve, onCancel }: MealsTableProps) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const tStudents = useSchoolTexts('students');
  const headers = [tField('student'), t('dietAndAllergies'), t('meal')];
  return (
    <Table label={t('mealsTitle')}>
      <TableHead>
        {headers.map((header) => (
          <Th key={header} className="px-3 sm:px-4">
            {header}
          </Th>
        ))}
      </TableHead>
      <TableBody>
        {rows.map(({ studentId, name, className, meal }) => (
          <Tr key={studentId} className="align-top">
            <Td className={CELL}>
              <p className="font-medium">{name}</p>
              <p className="text-muted-foreground">{className ?? tStudents('withoutClass')}</p>
            </Td>
            <Td className={CELL}>
              {meal ? <PupilDiet meal={meal} /> : <span className="text-muted-foreground">—</span>}
            </Td>
            <Td className={CELL}>
              {/* The button goes under the status on a phone, where a fourth column would not fit. */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {meal ? (
                  <StatusChip domain="reservation" value={meal.status}>
                    {t(`status.${meal.status}`)}
                  </StatusChip>
                ) : (
                  <span className="text-muted-foreground">{t('notBooked')}</span>
                )}
                {meal?.status === 'RESERVED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={tCommon('labelled', { label: t('cancel'), value: name })}
                    disabled={isBusy}
                    onClick={() => onCancel(meal)}
                  >
                    {t('cancel')}
                  </Button>
                )}
                {(!meal || meal.status === 'CANCELLED') && (
                  // In outline: the one filled button of the page books the whole class.
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={tCommon('labelled', { label: t('book'), value: name })}
                    disabled={isBusy}
                    onClick={() => onReserve(studentId)}
                  >
                    {t('book')}
                  </Button>
                )}
              </div>
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
