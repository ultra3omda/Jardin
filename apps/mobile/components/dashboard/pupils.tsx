import { useTranslation } from 'react-i18next';

import { Card } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { presenceStation, type Station } from '@/components/school-life/day-stations';
import { Thread } from '@/components/school-life/day-thread';
import { useMyGrades } from '@/lib/api/evaluations';
import type { MyChild } from '@/lib/api/parent';
import type { ChildPresence } from '@/lib/dashboard/child-presence';
import { averageText } from '@/lib/grades/marks';
import { ChildName, PresenceNote } from './child-name';

interface PupilDayProps {
  pupil: MyChild;
  presence: ChildPresence;
}

/**
 * A child at a school that gives marks: how they were marked today, and where they stand. A mark
 * is written in ink, never in red or green (MASTER.md § 4.3).
 */
export function PupilDay({ pupil, presence }: PupilDayProps) {
  const { t } = useTranslation();
  const { data: grades, isError, refetch } = useMyGrades();
  const average = grades?.find(({ studentId }) => studentId === pupil.id)?.average ?? null;
  const stations: Station[] = [
    presence.known === 'status' ? presenceStation(presence.status, t) : null,
    average === null
      ? null
      : {
          name: 'average' as const,
          icon: 'award' as const,
          title: t('home.figures.average'),
          words: t('classes.average', { value: averageText(average) }),
        },
  ].filter((station): station is Station => station !== null);
  return (
    <Card style={{ gap: 16 }}>
      <ChildName pupil={pupil} showsClass />
      {presence.known === 'count' ? <PresenceNote presence={presence} /> : null}
      <Thread stations={stations} />
      {isError && !grades ? (
        <ChoicesNotLoaded
          message={t('home.children.averagesNotLoaded')}
          onRetry={() => void refetch()}
        />
      ) : null}
    </Card>
  );
}
