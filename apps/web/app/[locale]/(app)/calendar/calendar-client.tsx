'use client';

import { schoolYearFrom } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { CALENDAR, deleteCalendarEvent, type CalendarEvent } from '@/lib/api/calendar';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';

import { CreateEventModal } from './create-event-modal';
import { EventsOfYear } from './events-of-year';

/** This year, the one being prepared, then the past ones from the latest. */
const YEARS_OFFERED = [0, 1, -1, -2, -3];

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
            />
            {canManage && (
              <Button type="button" variant="accent" onClick={() => setAdding(true)}>
                {t('new')}
              </Button>
            )}
          </div>
        }
      />

      <EventsOfYear key={year} year={year} onDelete={canManage ? setToDelete : undefined} />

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
