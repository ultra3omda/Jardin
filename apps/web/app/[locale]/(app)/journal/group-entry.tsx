'use client';

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { useUsualAnswers, type UsualAnswers } from '@/components/journal/choices';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { Answers, GroupChild, GroupEntryState, GroupField } from './use-group-entry';

const FIELDS = [
  { name: 'meals', text: 'fields.meals' },
  { name: 'nap', text: 'fields.nap' },
  { name: 'mood', text: 'fields.mood' },
  { name: 'activitiesNote', text: 'fields.activities' },
] as const satisfies { name: GroupField; text: string }[];

const ROW =
  'grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3 lg:grid-cols-[minmax(9rem,1.2fr)_11rem_11rem_11rem_minmax(12rem,2fr)] lg:items-center';

/** One line per child of a class, to write about all of them in one go. */
export function GroupEntry({ classId, group }: { classId: string; group: GroupEntryState }) {
  const t = useSchoolTexts('journal');
  const tClasses = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const { children, isLoading, loadError, reload, unsavedCount, isSaving, saveError } = group;

  if (!classId || (!isLoading && !loadError && children.length === 0)) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title={tClasses(classId ? 'noStudent' : 'choose')}
        description={t('groupHint')}
      />
    );
  }
  if (isLoading) return <TableSkeleton rows={6} cols={5} />;
  if (loadError) {
    return (
      <ErrorRetry
        message={tClasses('oneNotLoaded', { reason: errorMessage(loadError) })}
        onRetry={reload}
      />
    );
  }

  const filled = children.filter((child) => child.isFilled).length;
  return (
    <div className="rounded-lg border border-hairline bg-card">
      <ColumnNames />
      <fieldset disabled={isSaving} className="min-w-0">
        <WholeClass onFill={group.fillEmpty} />
        <ul>
          {children.map((child) => (
            <ChildRow key={child.studentId} child={child} onAnswer={group.answer} />
          ))}
        </ul>
      </fieldset>
      <div className="sticky bottom-0 space-y-3 rounded-b-lg border-t border-hairline bg-card px-4 py-3 shadow-raised">
        <NotSaved what={t('groupNotSaved')} error={saveError} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {t('filled', { count: filled, total: children.length })}{' '}
            {unsavedCount > 0 ? tCommon('unsaved', { count: unsavedCount }) : t('allSaved')}
          </p>
          <Button type="button" disabled={isSaving || unsavedCount === 0} onClick={group.save}>
            {isSaving ? tCommon('saving') : t('save')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Where there is room for one line per child, the cells do not repeat what they are about. */
function ColumnNames() {
  const t = useTranslations('journal');
  const tField = useTranslations('fields');
  return (
    <div
      aria-hidden="true"
      className={`${ROW} hidden rounded-t-lg border-b border-hairline bg-sunken text-sm font-semibold text-muted-foreground`}
    >
      <span>{tField('child')}</span>
      {FIELDS.map(({ name, text }) => (
        <span key={name}>{t(text)}</span>
      ))}
    </div>
  );
}

function WholeClass({ onFill }: { onFill: (answers: Answers) => void }) {
  const t = useSchoolTexts('journal');
  const [answers, setAnswers] = useState<Answers>({});
  return (
    <div className="rounded-t-lg border-b border-hairline bg-sunken py-1 lg:rounded-none">
      <div className={ROW}>
        <p className="col-span-2 text-sm font-semibold text-foreground lg:col-span-1">
          {t('wholeClass')}
        </p>
        {FIELDS.map(({ name, text }) =>
          name === 'mood' ? (
            // The affair of each child: it is not given to a whole class.
            <p key={name} className="hidden text-sm text-muted-foreground lg:block">
              {t('eachChild')}
            </p>
          ) : (
            <Answer
              key={name}
              field={name}
              label={t(text)}
              of={t('ofWholeClass')}
              text={answers[name] ?? ''}
              className={name === 'activitiesNote' ? 'col-span-2 lg:col-span-1' : undefined}
              onAnswer={(answer) => setAnswers({ ...answers, [name]: answer })}
            />
          ),
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
        <Button type="button" variant="outline" size="sm" onClick={() => onFill(answers)}>
          {t('fillEmpty')}
        </Button>
        <p className="text-sm text-muted-foreground">{t('fillEmptyHint')}</p>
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
  const t = useTranslations('journal');
  const tStatus = useTranslations('rollCall.status');
  return (
    <li className={`${ROW} border-b border-hairline last:border-0`}>
      <p className="col-span-2 text-sm font-medium text-foreground lg:col-span-1">
        {name}
        {isAbsent && (
          <span className="ms-2 text-sm font-normal text-muted-foreground">
            {tStatus('ABSENT')}
          </span>
        )}
      </p>
      {FIELDS.map(({ name: field, text }) => (
        <Answer
          key={field}
          field={field}
          label={t(text)}
          of={name}
          text={answers[field]}
          onAnswer={(answer) => onAnswer(studentId, field, answer)}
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
  const tCommon = useTranslations('common');
  // The activities are a free text: they have none.
  const answers: Partial<Record<GroupField, UsualAnswers>> = useUsualAnswers();
  const usual = answers[field];
  const cell = {
    'aria-label': tCommon('labelled', { label, value: whom }),
    value: text,
    // The bar at the bottom would otherwise hide a cell reached with the keyboard.
    className: 'scroll-mb-28',
  };
  return (
    <div className={className}>
      <span aria-hidden="true" className="text-sm text-muted-foreground lg:hidden">
        {label}
      </span>
      {usual ? (
        <Select {...cell} onChange={(event) => onAnswer(event.target.value)}>
          <option value="">—</option>
          {/* Written in the form of the child, in other words than the usual ones. */}
          {text && !usual.has(text) && <option value={text}>{text}</option>}
          {[...usual].map(([value, words]) => (
            <option key={value} value={value}>
              {words}
            </option>
          ))}
        </Select>
      ) : (
        <Input {...cell} maxLength={2000} onChange={(event) => onAnswer(event.target.value)} />
      )}
    </div>
  );
}
