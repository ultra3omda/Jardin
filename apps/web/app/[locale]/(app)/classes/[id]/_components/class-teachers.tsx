'use client';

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
        <p className="text-sm text-muted-foreground">{t('noTeacher')}</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {assignments.map((assignment) => (
            <li
              key={assignment.id}
              className="flex items-center justify-between gap-3 px-4 py-2 text-sm"
            >
              <Assignment assignment={assignment} />
              {canManage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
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
      <span className="font-medium">{nameOf(assignment)}</span>
      <span className="text-muted-foreground">{assignment.subject}</span>
      {assignment.isMainTeacher && (
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
          {t('main')}
        </span>
      )}
      {assignment.teacher?.isActive === false && <ClosedAccountBadge />}
    </span>
  );
}
