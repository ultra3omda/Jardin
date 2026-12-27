'use client';

import { useTranslations } from 'next-intl';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useToast } from '@/lib/ui/use-toast';

import { SETTINGS_COLUMN, SettingsSection } from '../../_components/settings-section';

/** The subjects that were put aside, to bring one back. */
export function ArchivedSubjects({ subjects }: { subjects: SchoolSubject[] }): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const restore = useUpdateSubject();
  const toast = useToast();

  return (
    <SettingsSection
      title={t('archivedOnes')}
      intro={t('archivedText')}
      className={SETTINGS_COLUMN}
    >
      <Refusal error={restore.error} />
      <ul className="divide-y divide-hairline">
        {subjects.map(({ id, name, emoji }) => (
          <li key={id} className="flex items-center justify-between gap-3 py-2">
            <span>
              {emoji && <span aria-hidden="true">{emoji} </span>}
              {name}
            </span>
            <Button
              variant="outline"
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
    </SettingsSection>
  );
}
