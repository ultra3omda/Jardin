'use client';

import { schoolYearFrom } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { PageHeader } from '@/components/ui/page-header';
import { CALENDAR, deleteCalendarEvent, useCalendar, type CalendarEvent } from '@/lib/api/calendar';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { cn } from '@/lib/utils';

import { CreateEventModal } from './create-event-modal';
import { EventsOfYear } from './events-of-year';

/** This year, the one being prepared, then the past ones from the latest. */
const YEARS_OFFERED = [0, 1, -1, -2, -3];
/** The look of a field, as wide as the year it shows. */
const YEAR_SELECT_CLASS = cn(SELECT_CLASS, 'w-auto');

export function CalendarClient(): JSX.Element {
  const t = useTranslations('calendar');
  const tCommon = useTranslations('common');
  const canManage = useAuthStore(
    ({ user }) => user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF',
  );
  const currentYear = useCurrentSchoolYear();
  const [chosenYear, setChosenYear] = useState<string | null>(null);
  const [isAdding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<CalendarEvent | null>(null);
  const year = chosenYear ?? currentYear;
  const add = (): void => setAdding(true);
  // An empty year offers its own button to fill it: the one of the head then steps back.
  const isEmpty = useCalendar(year).data?.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <YearSelect
              years={YEARS_OFFERED.map((offset) => schoolYearFrom(currentYear, offset))}
              value={year}
              onChange={setChosenYear}
              className={YEAR_SELECT_CLASS}
            />
            {canManage && (
              <Button type="button" variant={isEmpty ? 'outline' : 'default'} onClick={add}>
                {t('new')}
              </Button>
            )}
          </div>
        }
      />

      <EventsOfYear
        key={year}
        year={year}
        {...(canManage && { onAdd: add, onDelete: setToDelete })}
      />

      {isAdding && (
        <CreateEventModal
          onClose={() => setAdding(false)}
          onAdded={({ schoolYear }) => setChosenYear(schoolYear)}
        />
      )}
      {toDelete && (
        <ConfirmAction
          title={tCommon('deleteNamed', { name: toDelete.title })}
          description={t('removeText')}
          confirmLabel={t('remove')}
          destructive
          action={(token) => deleteCalendarEvent(token, toDelete.id)}
          refresh={[CALENDAR]}
          done={t('removed')}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
