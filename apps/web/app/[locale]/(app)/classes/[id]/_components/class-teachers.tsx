'use client';

import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { removeClassTeacher, type ClassTeacher, type SchoolClass } from '@/lib/api/classes';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { AssignTeacherForm } from './assign-teacher-form';
import { Section } from './section';

interface Props {
  schoolClass: SchoolClass;
  canManage: boolean;
}

/** Who has the class, and how to change it. */
export function ClassTeachers({ schoolClass, canManage }: Props) {
  const terms = useSchoolTerms();
  const [isAdding, setIsAdding] = useState(false);
  const [leaving, setLeaving] = useState<ClassTeacher | null>(null);
  const assignments = schoolClass.teachers ?? [];
  const form = {
    isOpen: isAdding,
    label: `Ajouter un ${terms.teacher.toLowerCase()}`,
    onToggle: () => setIsAdding(!isAdding),
  };

  return (
    <Section title={terms.teachers} form={canManage ? form : undefined}>
      {isAdding && (
        <AssignTeacherForm schoolClass={schoolClass} onDone={() => setIsAdding(false)} />
      )}
      {assignments.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucun {terms.teacher.toLowerCase()} pour le moment.
        </p>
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
                  aria-label={`Retirer ${nameOf(assignment)}`}
                  onClick={() => setLeaving(assignment)}
                >
                  Retirer
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {leaving && (
        <ConfirmAction
          title={`Retirer ${nameOf(leaving)} de ${schoolClass.name} ?`}
          description={`L’affectation « ${leaving.subject} » prend fin. Les cours déjà placés restent dans l’emploi du temps.`}
          confirmLabel="Retirer"
          destructive
          action={(token) => removeClassTeacher(token, leaving.id)}
          refresh={['classes']}
          done={`${nameOf(leaving)} n’a plus cette affectation.`}
          onClose={() => setLeaving(null)}
        />
      )}
    </Section>
  );
}

const nameOf = ({ teacher }: ClassTeacher) => `${teacher?.firstName} ${teacher?.lastName}`;

function Assignment({ assignment }: { assignment: ClassTeacher }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium">{nameOf(assignment)}</span>
      <span className="text-muted-foreground">{assignment.subject}</span>
      {assignment.isMainTeacher && (
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
          Principal
        </span>
      )}
      {assignment.teacher?.isActive === false && (
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          Compte fermé
        </span>
      )}
    </span>
  );
}
