import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, Notice, Picker, haptic } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { observationCategories } from '@/lib/api/observations';
import { CheckField } from './check-field';
import { useObservationForm } from './use-observation-form';

const TITLE_MAX = 160;
const CONTENT_MAX = 5000;

/** What became of the last sending: why it failed, or that it is written. */
function Outcome({ failure, isSaved }: { failure: Error | null; isSaved: boolean }) {
  const { t } = useTranslation();
  if (failure) {
    return (
      <Notice role="negative" accessibilityRole="alert" style={{ marginBottom: 12 }}>
        {t('observations.notSaved', { reason: failure.message })}
      </Notice>
    );
  }
  if (!isSaved) return null;
  return (
    <Notice role="positive" accessibilityLiveRegion="polite" style={{ marginBottom: 12 }}>
      {t('observations.created')}
    </Notice>
  );
}

/** Writes what has just been noticed about a pupil, then is ready for the next one. */
export function ObservationForm() {
  const { t } = useTranslation();
  const form = useObservationForm();
  const { words, errors, changeText, saveError, isSaved } = form;
  // A save that went through is felt, as it is read.
  useEffect(() => {
    if (isSaved) haptic('success');
  }, [isSaved]);
  return (
    <View>
      <StudentPicker
        required
        value={words.studentId}
        onChange={changeText('studentId')}
        error={errors.studentId}
      />
      <Picker
        label={t('fields.category')}
        value={words.category}
        onChange={form.changeCategory}
        options={observationCategories()}
      />
      <FormField
        label={t('fields.title')}
        required
        value={words.title}
        onChangeText={changeText('title')}
        error={errors.title}
        maxLength={TITLE_MAX}
        placeholder={t('observations.titleExample')}
      />
      <FormField
        label={t('observations.text')}
        required
        value={words.content}
        onChangeText={changeText('content')}
        error={errors.content}
        maxLength={CONTENT_MAX}
        multiline
        placeholder={t('observations.textExample')}
      />
      <CheckField
        label={t('observations.visible')}
        hint={t('observations.visibleHint')}
        isChecked={words.visibleToParent}
        onChange={form.changeVisibility}
      />
      <Outcome failure={saveError} isSaved={isSaved} />
      <Button label={t('common.create')} onPress={form.save} loading={form.isSaving} />
      <LeaveQuestion isUnsaved={form.isUnsaved} isSaving={form.isSaving} />
    </View>
  );
}
