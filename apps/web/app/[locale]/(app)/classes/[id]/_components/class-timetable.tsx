'use client';

import { useState, type ReactNode } from 'react';

import { dayOf, TimetableGrid } from '@/components/classes/timetable-grid';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { deleteTimeSlot, type SchoolClass, type TimeSlot } from '@/lib/api/classes';

import { LessonForm } from './lesson-form';
import { Section } from './section';

interface Props {
  schoolClass: SchoolClass;
  canManage: boolean;
}

/** The week of the class, and how to change it. */
export function ClassTimetable({ schoolClass, canManage }: Props) {
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<TimeSlot | null>(null);
  const lessons = schoolClass.timeSlots ?? [];
  const orphans = lessons.filter(hasLostTeacher).length;
  const form = {
    isOpen: isAdding,
    label: 'Ajouter un cours',
    onToggle: () => setIsAdding(!isAdding),
  };

  return (
    <Section title="Emploi du temps" form={canManage ? form : undefined}>
      {isAdding && <LessonForm schoolClass={schoolClass} onDone={() => setIsAdding(false)} />}
      {orphans > 0 && (
        <p className="rounded-md border border-ambre-300 bg-accent px-3 py-2 text-sm text-accent-foreground">
          {orphans} cours à réattribuer, car le compte de la personne qui les donnait est fermé.
        </p>
      )}
      {lessons.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun cours pour le moment.</p>
      ) : (
        <TimetableGrid
          lessons={lessons}
          detailOf={teacherOf}
          onRemove={canManage ? setRemoving : undefined}
        />
      )}
      {removing && (
        <ConfirmAction
          title="Supprimer ce cours ?"
          description={`${removing.subject}, le ${dayOf(removing)} de ${removing.periodStart} à ${removing.periodEnd}.`}
          confirmLabel="Supprimer"
          destructive
          action={(token) => deleteTimeSlot(token, removing.id)}
          refresh={['classes']}
          done="Le cours est supprimé."
          onClose={() => setRemoving(null)}
        />
      )}
    </Section>
  );
}

/** Only the direction is told of a closed account; for the others the lesson has nobody yet. */
const hasLostTeacher = ({ teacher }: TimeSlot) => teacher?.isActive === false;

function teacherOf(lesson: TimeSlot): ReactNode {
  if (hasLostTeacher(lesson)) return <strong>À réattribuer</strong>;
  const { teacher } = lesson;
  return teacher ? `${teacher.firstName.charAt(0)}. ${teacher.lastName}` : null;
}
