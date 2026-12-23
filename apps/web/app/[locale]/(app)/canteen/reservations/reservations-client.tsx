'use client';

import { useMemo, useState } from 'react';

import { AllergyWatch } from '@/components/canteen/allergy-watch';
import { DayMenu } from '@/components/canteen/day-menu';
import { MealsTable, type MealRow } from '@/components/canteen/meals-table';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { REGIME_LABELS } from '@/lib/api/canteen';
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
import { useToast } from '@/lib/ui/use-toast';

const SELECT =
  'h-10 rounded-md border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-navy-500';
const FIELD_LABEL = 'mb-1 block text-xs font-medium text-muted-foreground';

const FRENCH_LIST = new Intl.ListFormat('fr');

/** "32 repas : 20 Standard, 8 Halal et 4 Végétarien": what to cook, cancelled meals left out. */
function mealsByDiet(meals: Meal[]): string {
  const toServe = meals.filter(({ status }) => status !== 'CANCELLED');
  if (toServe.length === 0) return 'Aucun repas réservé ce jour-là.';
  const diets = Object.entries(REGIME_LABELS)
    .map(([regime, label]) => ({
      label,
      count: toServe.filter((meal) => meal.regime === regime).length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  return `${toServe.length} repas : ${FRENCH_LIST.format(diets.map(({ label, count }) => `${count} ${label}`))}`;
}

/** "1 repas réservé pour 28 élèves : 23 l'étaient déjà, 4 annulés n'ont pas été modifiés." */
function classBooking({ created, alreadyReserved, cancelled, total }: ReserveClassResult): string {
  const ending = (count: number) => (count > 1 ? 's' : '');
  const leftAlone = [
    alreadyReserved > 0 && `${alreadyReserved} l'${alreadyReserved > 1 ? 'étaient' : 'était'} déjà`,
    cancelled > 0 &&
      `${cancelled} annulé${ending(cancelled)} ${
        cancelled > 1 ? "n'ont pas été modifiés" : "n'a pas été modifié"
      }`,
  ].filter(Boolean);
  const booked = `${created} repas réservé${ending(created)} pour ${total} élève${ending(total)}`;
  return leftAlone.length > 0 ? `${booked} : ${leftAlone.join(', ')}.` : `${booked}.`;
}

export function ReservationsClient() {
  const role = useAuthStore((s) => s.user?.role);
  const { today } = useSchoolClock();
  const classes = useResource(['canteen', 'classes'], listClasses);

  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(today);

  if (role !== 'SCHOOL_ADMIN' && role !== 'STAFF') {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Accès non autorisé : la gestion des réservations est réservée à la direction et au
        personnel.
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="res-class" className={FIELD_LABEL}>
            Classe
          </label>
          <select
            id="res-class"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className={SELECT}
          >
            <option value="">Toutes les classes</option>
            {classes.data?.items.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="res-date" className={FIELD_LABEL}>
            Date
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
        <p className="text-sm text-muted-foreground">Choisissez une date pour voir ses repas.</p>
      )}
    </>
  );
}

/** The meals of a day: those of the whole school, or every pupil of one class with theirs. */
function MealsOfDay({ date, classId }: { date: string; classId: string }) {
  const pupils = useStudentDirectory({ classId, enabled: classId !== '' });
  const reservations = useReservations({ date, classId: classId || undefined });
  const { reserve, reserveClass, cancel, isBusy } = useMealActions(date, classId);

  const meals = useMemo(() => reservations.data ?? [], [reservations.data]);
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
        message="Impossible de charger les réservations."
        onRetry={() => {
          if (classId) pupils.refetch();
          reservations.refetch();
        }}
      />
    );
  }
  if (reservations.isLoading || pupils.isLoading) {
    return (
      <div className="space-y-2" role="status" aria-label="Chargement des repas">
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
          {mealsByDiet(meals)}
        </p>
        {classId ? (
          <Button onClick={reserveClass} disabled={isBusy || rows.length === 0}>
            Réserver toute la classe
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Choisissez une classe pour réserver.</p>
        )}
      </div>
      {rows.length > 0 ? (
        <MealsTable rows={rows} isBusy={isBusy} onReserve={reserve} onCancel={cancel} />
      ) : (
        classId && <p className="text-sm text-muted-foreground">Aucun élève dans cette classe.</p>
      )}
    </>
  );
}

function useMealActions(date: string, classId: string) {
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
          onSuccess: () => toast.success('Repas réservé.', studentId),
          onError: refused(studentId),
        },
      ),
    reserveClass: () =>
      classReservation.mutate(
        { classId, date },
        {
          onSuccess: (result) => toast.success(classBooking(result), classId),
          onError: refused(classId),
        },
      ),
    cancel: ({ id, studentId }: Meal) =>
      status.mutate(
        { id, status: 'CANCELLED' },
        {
          onSuccess: () => toast.success('Repas annulé.', studentId),
          onError: refused(studentId),
        },
      ),
  };
}
