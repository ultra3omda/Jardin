import { useTranslations } from 'next-intl';

import { ClassSign } from '@/components/classes/class-sign';
import { useClassTasks } from '@/components/classes/use-class-tasks';
import { Surface } from '@/components/ui/card';
import { EditMenu } from '@/components/ui/edit-menu';
import { StatusChip } from '@/components/ui/status-chip';
import { Link } from '@/i18n/routing';
import type { SchoolClass } from '@/lib/api/classes';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface Props {
  schoolClass: SchoolClass;
  /** The roll is called and marks are entered in the year in progress only. */
  isCurrent: boolean;
  /** Left out for those who can only read. */
  onTask?: (kind: 'edit' | 'delete') => void;
}

/**
 * One class: the card opens it, and its foot leads to what is done every day for it. The tint is
 * that of the level, so that the classes of one level are seen together.
 */
export function ClassCard({ schoolClass, isCurrent, onTask }: Props) {
  const tStudents = useSchoolTexts('students');
  const tSchedule = useSchoolTexts('schedule');
  const { list } = useFormats();
  const { id, name, level, studentCount: count = 0, lessonsToReassign = 0 } = schoolClass;
  return (
    <Surface asChild padding="none" className="relative flex flex-col hover:shadow-raised">
      <li>
        <div className="flex flex-1 items-start gap-3 p-4 sm:p-5">
          <ClassSign level={level} />
          <div className="min-w-0 flex-1 space-y-1">
            <Link
              href={`/classes/${id}` as never}
              // The whole card opens the class; what has a use of its own lies over this link.
              className="block break-words rounded-sm text-lg font-semibold leading-6 text-foreground after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {name}
            </Link>
            <p className="text-sm tabular-nums text-muted-foreground">
              {list([level, tStudents('count', { count })])}
            </p>
            {lessonsToReassign > 0 && (
              <StatusChip role="caution">
                {tSchedule('lessonsToReassign', { count: lessonsToReassign })}
              </StatusChip>
            )}
          </div>
          {onTask && (
            <EditMenu
              name={name}
              className="relative z-10 -me-2 -mt-2"
              onEdit={() => onTask('edit')}
              onDelete={() => onTask('delete')}
            />
          )}
        </div>
        {isCurrent && <DailyLinks classId={id} name={name} />}
      </li>
    </Surface>
  );
}

function DailyLinks({ classId, name }: { classId: string; name: string }) {
  const t = useTranslations('classes.daily');
  const tCommon = useTranslations('common');
  const tasks = useClassTasks(classId);
  if (tasks.length === 0) return null;
  return (
    <div className="relative z-10 flex flex-wrap gap-x-1 border-t border-hairline px-2 py-1">
      {tasks.map(({ name: task, href, icon: Icon }) => (
        <Link
          key={task}
          href={href as never}
          aria-label={tCommon('labelled', { label: t(task), value: name })}
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-primary hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {t(task)}
        </Link>
      ))}
    </div>
  );
}
