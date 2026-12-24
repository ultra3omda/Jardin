import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { formatDay } from '@/lib/api/classroom';
import type { Homework } from '@/lib/api/homework';

export type HomeworkAction = 'edit' | 'delete';

export interface HomeworkTableProps {
  items: Homework[];
  onOpen: (action: HomeworkAction, homework: Homework) => void;
}

const COLUMNS = ['Titre', 'Classe', 'Matière', 'Échéance', 'Rendus', 'Actions'];
const CELL = 'px-4 py-3 text-sm';

function handedInText({ submissionCount, submittedCount }: Homework): string {
  if (submissionCount === 0) return 'Pas encore suivi';
  return `${submittedCount} rendu${submittedCount > 1 ? 's' : ''}`;
}

export function HomeworkTable({ items, onOpen }: HomeworkTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((homework) => (
            <HomeworkRow key={homework.id} homework={homework} onOpen={onOpen} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HomeworkRow({
  homework,
  onOpen,
}: { homework: Homework } & Pick<HomeworkTableProps, 'onOpen'>) {
  const { id, title, className, subjectName, dueDate } = homework;
  return (
    <tr className="hover:bg-muted/30">
      <td className={`${CELL} font-medium`}>{title}</td>
      <td className={`${CELL} text-muted-foreground`}>{className}</td>
      <td className={`${CELL} text-muted-foreground`}>{subjectName}</td>
      <td className={`${CELL} tabular-nums text-muted-foreground`}>{formatDay(dueDate)}</td>
      <td className={`${CELL} whitespace-nowrap tabular-nums`}>{handedInText(homework)}</td>
      <td className={CELL}>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/homework/${id}`} aria-label={`Suivi : ${title}`}>
              Suivi
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Modifier : ${title}`}
            onClick={() => onOpen('edit', homework)}
          >
            Modifier
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Supprimer : ${title}`}
            onClick={() => onOpen('delete', homework)}
          >
            Supprimer
          </Button>
        </div>
      </td>
    </tr>
  );
}
