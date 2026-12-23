import { Button } from '@/components/ui/button';
import type { SchoolSubject } from '@/lib/api/subjects';
import { scoreText } from '@/lib/grades/score-input';

interface SubjectsTableProps {
  subjects: SchoolSubject[];
  onEdit: (subject: SchoolSubject) => void;
  /** Deletes a subject that nothing uses, archives any other. */
  onRemove: (subject: SchoolSubject) => void;
}

export function SubjectsTable({ subjects, onEdit, onRemove }: SubjectsTableProps): JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold uppercase tracking-wide text-navy-700">
            {['Matière', 'Niveaux', 'Coefficient', 'Actions'].map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {subjects.map((subject) => (
            <tr key={subject.id} className="border-b last:border-0 hover:bg-slate-50">
              <th scope="row" className="px-4 py-3 text-start font-medium text-navy-900">
                {subject.emoji && <span aria-hidden="true">{subject.emoji} </span>}
                {subject.name}
              </th>
              <td className="px-4 py-3">
                <Levels levels={subject.levels} />
              </td>
              <td className="px-4 py-3 text-navy-700">{scoreText(subject.coefficient)}</td>
              <td className="px-4 py-2">
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Modifier ${subject.name}`}
                    onClick={() => onEdit(subject)}
                  >
                    Modifier
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${subject.isUsed ? 'Archiver' : 'Supprimer'} ${subject.name}`}
                    onClick={() => onRemove(subject)}
                  >
                    {subject.isUsed ? 'Archiver' : 'Supprimer'}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Levels({ levels }: { levels: string[] }): JSX.Element {
  if (levels.length === 0) return <span className="text-muted-foreground">Tous les niveaux</span>;
  return (
    <ul className="flex flex-wrap gap-1">
      {levels.map((level) => (
        <li key={level} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-navy-700">
          {level}
        </li>
      ))}
    </ul>
  );
}
