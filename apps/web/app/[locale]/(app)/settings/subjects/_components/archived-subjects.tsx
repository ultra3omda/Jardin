'use client';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useToast } from '@/lib/ui/use-toast';

/** The subjects that were put aside, to bring one back. */
export function ArchivedSubjects({ subjects }: { subjects: SchoolSubject[] }): JSX.Element {
  const restore = useUpdateSubject();
  const toast = useToast();

  return (
    <section
      aria-labelledby="archived-subjects"
      className="rounded-xl border bg-white p-5 shadow-sm"
    >
      <h2 id="archived-subjects" className="font-semibold text-navy-900">
        Matières archivées
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Elles ne sont plus proposées. Leurs notes sont gardées et comptent toujours dans les
        moyennes.
      </p>
      <Refusal error={restore.error} />
      <ul className="mt-2 divide-y divide-slate-100">
        {subjects.map(({ id, name, emoji }) => (
          <li key={id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>
              {emoji && <span aria-hidden="true">{emoji} </span>}
              {name}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={restore.isPending}
              aria-label={`Restaurer ${name}`}
              onClick={() =>
                restore.mutate(
                  { id, archived: false },
                  { onSuccess: () => toast.success('Matière restaurée.') },
                )
              }
            >
              Restaurer
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
