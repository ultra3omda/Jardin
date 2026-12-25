import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { observationCategories } from '@/lib/api/observations';
import { CheckField } from './check-field';
import { useObservationForm } from './use-observation-form';

const TITLE_MAX = 160;
const CONTENT_MAX = 5000;

/** Writes what has just been noticed about a pupil, then is ready for the next one. */
export function ObservationForm() {
  const { t } = useTranslation();
  const form = useObservationForm();
  const { words, errors, changeText, saveError } = form;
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
      {saveError ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.danger, marginBottom: 10 }}
        >
          {t('observations.notSaved', { reason: saveError.message })}
        </Text>
      ) : null}
      {form.isSaved ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            fontSize: 13,
            fontWeight: '700',
            color: colors.success,
            marginBottom: 10,
          }}
        >
          {t('observations.created')}
        </Text>
      ) : null}
      <Button label={t('common.create')} onPress={form.save} loading={form.isSaving} />
      <LeaveQuestion isUnsaved={form.isUnsaved} isSaving={form.isSaving} />
    </View>
  );
}
