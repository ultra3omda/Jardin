import type { CanteenMenu } from '@/lib/api/canteen';
import { cn } from '@/lib/utils';

const TERM = 'text-xs font-medium uppercase text-muted-foreground';

/**
 * What a menu serves and contains. A course that nobody wrote is only shown when no
 * dish of the catalogue says what is served. Allergens nobody wrote are said to be
 * missing: a blank would look like a menu without any.
 */
export function MenuContents({ menu, className }: { menu: CanteenMenu; className?: string }) {
  const { starter, main, dessert, vegetarian, dishes, allergens } = menu;
  const courses = [
    { name: 'Entrée', served: starter },
    { name: 'Plat', served: main },
    { name: 'Dessert', served: dessert },
  ].filter(({ served }) => served || dishes.length === 0);

  return (
    <dl className={cn('text-sm', className)}>
      {courses.map(({ name, served }) => (
        <div key={name}>
          <dt className={TERM}>{name}</dt>
          <dd>{served || '—'}</dd>
        </div>
      ))}
      {vegetarian && (
        <div className="rounded-md bg-green-50 px-2 py-1">
          <dt className="text-xs font-medium uppercase text-green-700">Végétarien</dt>
          <dd className="text-xs text-green-800">{vegetarian}</dd>
        </div>
      )}
      {dishes.length > 0 && (
        <div>
          <dt className={TERM}>Plats servis</dt>
          <dd>{dishes.map((dish) => dish.name).join(', ')}</dd>
        </div>
      )}
      <div>
        <dt className={TERM}>Allergènes</dt>
        <dd className={cn(allergens.length > 0 && 'font-medium')}>
          {allergens.join(', ') || 'Non renseignés'}
        </dd>
      </div>
    </dl>
  );
}
