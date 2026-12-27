'use client';

import {
  clearSelection,
  isAllSelected,
  selectAllStudents,
  selectionToArray,
  toggleStudent,
} from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface StudentMultiSelectProps {
  /** Roster to choose from (typically the students of the selected class). */
  students: { id: string; name: string }[];
  /** Currently selected student ids (controlled). */
  value: string[];
  /** Called with the new selection on every change. */
  onChange: (ids: string[]) => void;
  label?: string;
  emptyHint?: string;
  /** Tailwind max-height for the scrollable list: best in the middle of a line. */
  maxHeightClass?: string;
  /** While what was chosen is being sent. */
  disabled?: boolean;
}

/**
 * Reusable "pick students" control. Pair it with a parent that initialises
 * `value` to the whole roster (all checked by default) — see
 * `@ecole-saas/shared` selection helpers. Provides all / none shortcuts,
 * a live counter and per-student toggles.
 */
export function StudentMultiSelect({
  students,
  value,
  onChange,
  label,
  emptyHint,
  // Six lines and a half: the one that is cut in two shows that the list goes on.
  maxHeightClass = 'max-h-52',
  disabled = false,
}: StudentMultiSelectProps) {
  const t = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const allIds = students.map((s) => s.id);
  const selected = new Set(value);
  const allChecked = isAllSelected(selected, allIds);

  return (
    <fieldset disabled={disabled} className="rounded-lg border border-hairline p-3">
      <legend className="px-1 text-sm font-medium tabular-nums text-foreground">
        {t('chosenOf', {
          label: label ?? t('students'),
          chosen: value.length,
          total: students.length,
        })}
      </legend>

      {students.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyHint ?? t('noStudent')}</p>
      ) : (
        <>
          <div className="mb-2 flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange(selectionToArray(selectAllStudents(allIds)))}
              disabled={allChecked}
            >
              {tCommon('selectAll')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange(selectionToArray(clearSelection()))}
              disabled={value.length === 0}
            >
              {tCommon('selectNone')}
            </Button>
          </div>

          <div className={`${maxHeightClass} space-y-1 overflow-y-auto`}>
            {students.map((s) => (
              <label
                key={s.id}
                className="flex cursor-pointer items-center gap-2 rounded-sm px-1 py-1 text-sm text-foreground hover:bg-accent"
              >
                <input
                  type="checkbox"
                  checked={selected.has(s.id)}
                  onChange={() => onChange(selectionToArray(toggleStudent(selected, s.id)))}
                  className="h-4 w-4 accent-primary"
                />
                {s.name}
              </label>
            ))}
          </div>
        </>
      )}
    </fieldset>
  );
}
