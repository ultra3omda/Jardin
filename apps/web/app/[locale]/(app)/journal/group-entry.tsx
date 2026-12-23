'use client';

import { Users } from 'lucide-react';
import { useState } from 'react';

import { unsavedText } from '@/components/attendance/class-day-filter';
import { NotSaved } from '@/components/crud/not-saved';
import { MEALS, MOODS, NAPS } from '@/components/journal/choices';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useErrorMessage } from '@/lib/api/use-error-message';
import type { Answers, GroupChild, GroupEntryState, GroupField } from './use-group-entry';

const FIELDS: { name: GroupField; label: string }[] = [
  { name: 'meals', label: 'Repas' },
  { name: 'nap', label: 'Sieste' },
  { name: 'mood', label: 'Humeur' },
  { name: 'activitiesNote', label: 'Activités' },
];

const ROW =
  'grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3 lg:grid lg:grid-cols-[minmax(9rem,1.2fr)_9rem_9rem_9rem_minmax(12rem,2fr)] lg:items-center';

/** The usual answers of a field, by what is stored. `null` for a free text. */
const USUAL: Record<GroupField, Record<string, string> | null> = {
  meals: Object.fromEntries(MEALS.map((meal) => [meal, meal])),
  nap: Object.fromEntries(NAPS.map((nap) => [nap, nap])),
  mood: Object.fromEntries(
    Object.entries(MOODS).map(([mood, { emoji, label }]) => [mood, `${emoji} ${label}`]),
  ),
  activitiesNote: null,
};

/** One line per child of a class, to write about all of them in one go. */
export function GroupEntry({ classId, group }: { classId: string; group: GroupEntryState }) {
  const errorMessage = useErrorMessage();
  const { children, isLoading, loadError, reload, unsavedCount, isSaving, saveError } = group;

  if (!classId || (!isLoading && !loadError && children.length === 0)) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title={classId ? 'Aucun élève dans cette classe' : 'Choisissez une classe'}
        description="Le journal se remplit classe par classe, une ligne par enfant."
      />
    );
  }
  if (isLoading) return <TableSkeleton rows={6} cols={5} />;
  if (loadError) {
    return (
      <ErrorRetry
        message={`Cette classe n'a pas pu être chargée. ${errorMessage(loadError)}`}
        onRetry={reload}
      />
    );
  }

  const filled = children.filter((child) => child.isFilled).length;
  return (
    <div className="rounded-xl border bg-white shadow-sm">
      <ColumnNames />
      <fieldset disabled={isSaving} className="min-w-0">
        <WholeClass onFill={group.fillEmpty} />
        <ul>
          {children.map((child) => (
            <ChildRow key={child.studentId} child={child} onAnswer={group.answer} />
          ))}
        </ul>
      </fieldset>
      <div className="sticky bottom-0 space-y-3 rounded-b-xl border-t bg-white px-4 py-3">
        <NotSaved what="Le journal n'est pas enregistré." error={saveError} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {filled > 1
              ? `${filled} lignes sur ${children.length} sont remplies.`
              : `${filled} ligne sur ${children.length} est remplie.`}{' '}
            {unsavedCount > 0 ? `${unsavedText(unsavedCount)}.` : 'Tout est enregistré.'}
          </p>
          <Button
            type="button"
            variant="accent"
            disabled={isSaving || unsavedCount === 0}
            onClick={group.save}
          >
            {isSaving ? 'Enregistrement…' : 'Enregistrer le journal'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Where there is room for one line per child, the cells do not repeat what they are about. */
function ColumnNames() {
  return (
    <div
      aria-hidden="true"
      className={`${ROW} hidden rounded-t-xl border-b bg-slate-50 text-xs font-semibold uppercase tracking-wide text-navy-700`}
    >
      <span>Enfant</span>
      {FIELDS.map(({ name, label }) => (
        <span key={name}>{label}</span>
      ))}
    </div>
  );
}

function WholeClass({ onFill }: { onFill: (answers: Answers) => void }) {
  const [answers, setAnswers] = useState<Answers>({});
  return (
    <div className="rounded-t-xl border-b bg-slate-50 py-1 lg:rounded-none">
      <div className={ROW}>
        <p className="col-span-2 text-sm font-semibold text-navy-900 lg:col-span-1">
          Toute la classe
        </p>
        {FIELDS.map(({ name, label }) =>
          name === 'mood' ? (
            // The affair of each child: it is not given to a whole class.
            <p key={name} className="hidden text-xs text-ink-500 lg:block">
              Enfant par enfant
            </p>
          ) : (
            <Answer
              key={name}
              field={name}
              label={label}
              of="toute la classe"
              text={answers[name] ?? ''}
              className={name === 'activitiesNote' ? 'col-span-2 lg:col-span-1' : undefined}
              onAnswer={(text) => setAnswers({ ...answers, [name]: text })}
            />
          ),
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
        <Button type="button" variant="outline" size="sm" onClick={() => onFill(answers)}>
          Remplir les cases vides
        </Button>
        <p className="text-xs text-ink-500">
          Ce qui est déjà rempli ne change pas, et les absents sont laissés de côté.
        </p>
      </div>
    </div>
  );
}

function ChildRow({
  child: { studentId, name, isAbsent, answers },
  onAnswer,
}: {
  child: GroupChild;
  onAnswer: GroupEntryState['answer'];
}) {
  return (
    <li className={`${ROW} border-b last:border-0`}>
      <p className="col-span-2 text-sm font-medium lg:col-span-1">
        {name}
        {isAbsent && <span className="ms-2 text-xs font-normal text-ink-500">Absent</span>}
      </p>
      {FIELDS.map(({ name: field, label }) => (
        <Answer
          key={field}
          field={field}
          label={label}
          of={name}
          text={answers[field]}
          onAnswer={(text) => onAnswer(studentId, field, text)}
        />
      ))}
    </li>
  );
}

/** One cell: a choice among the usual answers, or a free text. */
function Answer({
  field,
  label,
  of: whom,
  text,
  className,
  onAnswer,
}: {
  field: GroupField;
  label: string;
  of: string;
  text: string;
  className?: string;
  onAnswer: (text: string) => void;
}) {
  const usual = USUAL[field];
  const cell = {
    'aria-label': `${label} : ${whom}`,
    value: text,
    // The bar at the bottom would otherwise hide a cell reached with the keyboard.
    className: 'h-10 w-full scroll-mb-28 rounded-md border bg-white px-2 text-sm',
  };
  return (
    <div className={className}>
      <span aria-hidden="true" className="text-xs text-ink-500 lg:hidden">
        {label}
      </span>
      {usual ? (
        <select {...cell} onChange={(event) => onAnswer(event.target.value)}>
          <option value="">—</option>
          {/* Written in the form of the child, in other words than the usual ones. */}
          {text && !(text in usual) && <option value={text}>{text}</option>}
          {Object.entries(usual).map(([value, words]) => (
            <option key={value} value={value}>
              {words}
            </option>
          ))}
        </select>
      ) : (
        <Input {...cell} maxLength={2000} onChange={(event) => onAnswer(event.target.value)} />
      )}
    </div>
  );
}
