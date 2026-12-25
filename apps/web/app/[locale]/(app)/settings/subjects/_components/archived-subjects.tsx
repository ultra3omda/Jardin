'use client';

import { useTranslations } from 'next-intl';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useToast } from '@/lib/ui/use-toast';

/** The subjects that were put aside, to bring one back. */
export function ArchivedSubjects({ subjects }: { subjects: SchoolSubject[] }): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const restore = useUpdateSubject();
  const toast = useToast();

  return (
    <section
      aria-labelledby="archived-subjects"
      className="rounded-xl border bg-white p-5 shadow-sm"
    >
      <h2 id="archived-subjects" className="font-semibold text-navy-900">
        {t('archivedOnes')}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('archivedText')}</p>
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
              aria-label={tCommon('labelled', { label: t('restore'), value: name })}
              onClick={() =>
                restore.mutate(
                  { id, archived: false },
                  { onSuccess: () => toast.success(t('restored')) },
                )
              }
            >
              {t('restore')}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
