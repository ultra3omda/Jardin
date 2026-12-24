'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { AllergyWatch } from '@/components/canteen/allergy-watch';
import { DayMenu } from '@/components/canteen/day-menu';
import { MealsTable, type MealRow } from '@/components/canteen/meals-table';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import {
  useReservations,
  useReserve,
  useReserveClass,
  useSetReservationStatus,
  type Meal,
  type ReserveClassResult,
} from '@/lib/api/canteen-reservation';
import { listClasses } from '@/lib/api/classes';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useStudentDirectory } from '@/lib/api/student-directory';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { REGIMES } from '@/lib/validation/canteen.schemas';

const SELECT =
  'h-10 rounded-md border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-navy-500';
const FIELD_LABEL = 'mb-1 block text-xs font-medium text-muted-foreground';

/** "32 repas : 20 Standard, 8 Halal, 4 Végétarien": what to cook, cancelled meals left out. */
function useMealsByDiet(meals: Meal[]): string {
  const t = useTranslations('canteen');
  const { list } = useFormats();
  const toServe = meals.filter(({ status }) => status !== 'CANCELLED');
  if (toServe.length === 0) return t('nothingBooked');
  const diets = REGIMES.map((regime) => ({
    regime,
    count: toServe.filter((meal) => meal.regime === regime).length,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  return t('mealsToCook', {
    count: toServe.length,
    diets: list(diets.map(({ regime, count }) => `${count} ${t(`regimes.${regime}`)}`)),
  });
}

/** "1 repas réservé. 23 élèves en avaient déjà un. 4 repas annulés restent annulés." */
function classBooking(
  { created, alreadyReserved, cancelled }: ReserveClassResult,
  t: TextsOf<'canteen'>,
): string {
  return [
    t('mealsBooked', { count: created }),
    alreadyReserved > 0 && t('alreadyBooked', { count: alreadyReserved }),
    cancelled > 0 && t('stillCancelled', { count: cancelled }),
  ]
    .filter(Boolean)
    .join(' ');
}

export function ReservationsClient() {
  const t = useSchoolTexts('canteen');
  const tField = useSchoolTexts('fields');
  const tClasses = useSchoolTexts('classes');
  const role = useAuthStore((s) => s.user?.role);
  const { today } = useSchoolClock();
  const classes = useResource(['canteen', 'classes'], listClasses);

  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(today);

  if (role !== 'SCHOOL_ADMIN' && role !== 'STAFF') {
    return (
      <div className="space-y-6">
        <PageHeader title={t('mealsTitle')} />
        <ReservedTo people="staff" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('mealsTitle')} description={t('mealsIntro')} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="res-class" className={FIELD_LABEL}>
            {tField('class')}
          </label>
          <select
            id="res-class"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className={SELECT}
          >
            <option value="">{tClasses('all')}</option>
            {classes.data?.items.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="res-date" className={FIELD_LABEL}>
            {tField('date')}
          </label>
          <input
            id="res-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={SELECT}
          />
        </div>
      </div>
      {date ? (
        <MealsOfDay date={date} classId={classId} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('chooseDay')}</p>
      )}
    </div>
  );
}

/** The meals of a day: those of the whole school, or every pupil of one class with theirs. */
function MealsOfDay({ date, classId }: { date: string; classId: string }) {
  const t = useSchoolTexts('canteen');
  const tClasses = useSchoolTexts('classes');
  const pupils = useStudentDirectory({ classId, enabled: classId !== '' });
  const reservations = useReservations({ date, classId: classId || undefined });
  const { reserve, reserveClass, cancel, isBusy } = useMealActions(date, classId);

  const meals = useMemo(() => reservations.data ?? [], [reservations.data]);
  const mealsByDiet = useMealsByDiet(meals);
  const rows = useMemo<MealRow[]>(() => {
    if (!classId) return meals.map((meal) => ({ ...meal, name: meal.studentName, meal }));
    const mealOf = new Map(meals.map((meal) => [meal.studentId, meal]));
    return (pupils.data ?? []).map(({ id, firstName, lastName, className }) => ({
      studentId: id,
      name: `${firstName} ${lastName}`,
      className,
      meal: mealOf.get(id),
    }));
  }, [classId, meals, pupils.data]);

  if (reservations.isError || pupils.isError) {
    return (
      <ErrorRetry
        message={t('bookingsNotLoaded')}
        onRetry={() => {
          if (classId) pupils.refetch();
          reservations.refetch();
        }}
      />
    );
  }
  if (reservations.isLoading || pupils.isLoading) {
    return (
      <div className="space-y-2" role="status" aria-label={t('loadingMeals')}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }
  return (
    <>
      <AllergyWatch meals={meals} />
      <DayMenu day={date} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="font-medium">
          {mealsByDiet}
        </p>
        {classId ? (
          <Button onClick={reserveClass} disabled={isBusy || rows.length === 0}>
            {t('bookAll')}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t('chooseToBook')}</p>
        )}
      </div>
      {rows.length > 0 ? (
        <MealsTable rows={rows} isBusy={isBusy} onReserve={reserve} onCancel={cancel} />
      ) : (
        classId && <p className="text-sm text-muted-foreground">{tClasses('noStudent')}</p>
      )}
    </>
  );
}

function useMealActions(date: string, classId: string) {
  const t = useSchoolTexts('canteen');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const reservation = useReserve();
  const classReservation = useReserveClass();
  const status = useSetReservationStatus();
  // What is said of one pupil, or of one class, leaves alone what was said of another.
  const refused = (about: string) => (error: unknown) => toast.error(errorMessage(error), about);

  return {
    isBusy: reservation.isPending || classReservation.isPending || status.isPending,
    reserve: (studentId: string) =>
      reservation.mutate(
        { studentId, date },
        {
          onSuccess: () => toast.success(t('mealBooked'), studentId),
          onError: refused(studentId),
        },
      ),
    reserveClass: () =>
      classReservation.mutate(
        { classId, date },
        {
          onSuccess: (result) => toast.success(classBooking(result, t), classId),
          onError: refused(classId),
        },
      ),
    cancel: ({ id, studentId }: Meal) =>
      status.mutate(
        { id, status: 'CANCELLED' },
        {
          onSuccess: () => toast.success(t('mealCancelled'), studentId),
          onError: refused(studentId),
        },
      ),
  };
}
