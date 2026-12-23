import type { Route } from 'next';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { LeftBehindPupil, PromotionResult } from '@/lib/api/class-promotion';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';

import { LeftBehind } from './left-behind';
import { Card } from './step-card';

const PERIODS = { href: '/settings/grade-periods', label: 'Les périodes de notes' };

/** What stays with the old classes: a promotion only moves the pupils. */
const stillToDo = ({ isKindergarten }: SchoolTerms) => [
  { href: '/classes', label: 'Les enseignants et l’emploi du temps de chaque classe' },
  ...(isKindergarten ? [] : [PERIODS]),
  { href: '/frais/affectation', label: 'Les frais de chaque classe' },
];

interface Props {
  result: PromotionResult;
  /** Those the summary had announced: they still need a class. */
  leftBehind: readonly LeftBehindPupil[];
  toYear: string;
  onRestart: () => void;
}

export function PromotionDone({ result, leftBehind, toYear, onRestart }: Props) {
  const terms = useSchoolTerms();
  return (
    <Card title="Passage effectué" takesFocus>
      <p className="text-sm">
        {sumUp(result, toYear, terms)} Vous pouvez encore l’annuler plus bas.
      </p>
      <LeftBehind pupils={leftBehind} toYear={toYear} />
      <div className="text-sm">
        <p>
          Seuls les {terms.students.toLowerCase()} ont changé de classe. Il reste à préparer pour{' '}
          {toYear} :
        </p>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          {stillToDo(terms).map(({ href, label }) => (
            <li key={href}>
              <Link href={href as Route} className="font-medium text-primary hover:underline">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Button type="button" variant="outline" onClick={onRestart}>
        Faire un autre passage
      </Button>
    </Card>
  );
}

function sumUp({ promoted, graduated }: PromotionResult, toYear: string, terms: SchoolTerms) {
  const moved = promoted - graduated;
  const parts = [
    moved > 0 &&
      `${countStudents(moved, terms)} ${moved > 1 ? 'sont passés' : 'est passé'} en ${toYear}`,
    graduated > 0 &&
      `${countStudents(graduated, terms)} ${graduated > 1 ? 'ont' : 'a'} quitté l’école`,
  ];
  return `${parts.filter(Boolean).join(', ')}.`;
}
