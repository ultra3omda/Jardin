import { Button } from '@/components/ui/button';
import {
  RESERVATION_STATUS_LABELS,
  type Meal,
  type ReservationStatus,
} from '@/lib/api/canteen-reservation';

import { PupilDiet } from './pupil-diet';

/** A child, with their meal of the day when there is one. */
export interface MealRow {
  studentId: string;
  name: string;
  className: string | null;
  meal?: Meal;
}

const STATUS_BADGE: Record<ReservationStatus, string> = {
  RESERVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200',
  CANCELLED: 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300',
  SERVED: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-200',
};

const HEADERS = ['Élève', 'Régime et allergies', 'Repas'] as const;
const CELL = 'px-3 py-3 sm:px-4';

export interface MealsTableProps {
  rows: MealRow[];
  /** While a booking or a cancellation is under way. */
  isBusy: boolean;
  onReserve: (studentId: string) => void;
  onCancel: (meal: Meal) => void;
}

export function MealsTable({ rows, isBusy, onReserve, onCancel }: MealsTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            {HEADERS.map((header) => (
              <th
                key={header}
                scope="col"
                className={`${CELL} text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground`}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ studentId, name, className, meal }) => (
            <tr key={studentId} className="align-top hover:bg-muted/30">
              <td className={`${CELL} text-sm`}>
                <p className="font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">{className ?? 'Sans classe'}</p>
              </td>
              <td className={CELL}>
                {meal ? (
                  <PupilDiet meal={meal} />
                ) : (
                  <span className="text-sm text-muted-foreground">—</span>
                )}
              </td>
              <td className={CELL}>
                {/* The button goes under the status on a phone, where a fourth column would not fit. */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {meal ? (
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[meal.status]}`}
                    >
                      {RESERVATION_STATUS_LABELS[meal.status]}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">Non réservé</span>
                  )}
                  {meal?.status === 'RESERVED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Annuler pour ${name}`}
                      disabled={isBusy}
                      onClick={() => onCancel(meal)}
                    >
                      Annuler
                    </Button>
                  )}
                  {(!meal || meal.status === 'CANCELLED') && (
                    <Button
                      size="sm"
                      aria-label={`Réserver pour ${name}`}
                      disabled={isBusy}
                      onClick={() => onReserve(studentId)}
                    >
                      Réserver
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
