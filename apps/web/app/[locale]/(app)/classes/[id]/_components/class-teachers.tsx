'use client';

import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { removeClassTeacher, type ClassTeacher, type SchoolClass } from '@/lib/api/classes';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { AssignTeacherForm } from './assign-teacher-form';
import { Section } from './section';

interface Props {
  schoolClass: SchoolClass;
  canManage: boolean;
}

/** Who has the class, and how to change it. */
export function ClassTeachers({ schoolClass, canManage }: Props) {
  const t = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const [isAdding, setIsAdding] = useState(false);
  const [leaving, setLeaving] = useState<ClassTeacher | null>(null);
  const assignments = schoolClass.teachers ?? [];
  const form = {
    isOpen: isAdding,
    label: t('addTeacher'),
    onToggle: () => setIsAdding(!isAdding),
  };

  return (
    <Section title={tField('teachers')} form={canManage ? form : undefined}>
      {isAdding && (
        <AssignTeacherForm schoolClass={schoolClass} onDone={() => setIsAdding(false)} />
      )}
      {assignments.length === 0 ? (
        <p className="text-base text-muted-foreground">{t('noTeacher')}</p>
      ) : (
        <ul className="divide-y divide-hairline rounded-lg border border-hairline bg-card">
          {assignments.map((assignment) => (
            <li
              key={assignment.id}
              className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 pe-2 ps-4 text-sm"
            >
              <Assignment assignment={assignment} />
              {canManage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-negative hover:bg-negative-soft"
                  aria-label={tCommon('labelled', {
                    label: tCommon('remove'),
                    value: nameOf(assignment),
                  })}
                  onClick={() => setLeaving(assignment)}
                >
                  {tCommon('remove')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {leaving && (
        <ConfirmAction
          title={t('leaveQuestion', { name: nameOf(leaving), className: schoolClass.name })}
          description={t('leaveText', { subject: leaving.subject })}
          confirmLabel={tCommon('remove')}
          destructive
          action={(token) => removeClassTeacher(token, leaving.id)}
          refresh={['classes']}
          done={t('left', { name: nameOf(leaving) })}
          onClose={() => setLeaving(null)}
        />
      )}
    </Section>
  );
}

const nameOf = ({ teacher }: ClassTeacher) => `${teacher?.firstName} ${teacher?.lastName}`;

function Assignment({ assignment }: { assignment: ClassTeacher }) {
  const t = useTranslations('classes');
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium text-foreground">{nameOf(assignment)}</span>
      <span className="text-muted-foreground">{assignment.subject}</span>
      {assignment.isMainTeacher && (
        // A role, not a status: an icon and a word on a sunken background.
        <span className="inline-flex min-h-6 items-center gap-1.5 rounded-full bg-sunken pe-2.5 ps-2 text-xs font-semibold text-muted-foreground">
          <Star className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('main')}
        </span>
      )}
      {assignment.teacher?.isActive === false && <ClosedAccountBadge />}
    </span>
  );
}
