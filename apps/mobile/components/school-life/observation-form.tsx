import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { OBSERVATION_CATEGORIES } from '@/lib/api/observations';
import { CheckField } from './check-field';
import { useObservationForm } from './use-observation-form';

const TITLE_MAX = 160;
const CONTENT_MAX = 5000;

/** Writes what has just been noticed about a pupil, then is ready for the next one. */
export function ObservationForm() {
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
        label="Catégorie"
        value={words.category}
        onChange={form.changeCategory}
        options={OBSERVATION_CATEGORIES}
      />
      <FormField
        label="Titre"
        required
        value={words.title}
        onChangeText={changeText('title')}
        error={errors.title}
        maxLength={TITLE_MAX}
        placeholder="Progrès en motricité fine"
      />
      <FormField
        label="Observation"
        required
        value={words.content}
        onChangeText={changeText('content')}
        error={errors.content}
        maxLength={CONTENT_MAX}
        multiline
        placeholder="Ce que vous avez remarqué…"
      />
      <CheckField
        label="Visible par les parents"
        hint="Ils sont prévenus une fois, dès qu'elle devient visible."
        isChecked={words.visibleToParent}
        onChange={form.changeVisibility}
      />
      {saveError ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.status.danger500, marginBottom: 10 }}
        >
          L&apos;observation n&apos;est pas enregistrée. {saveError.message}
        </Text>
      ) : null}
      {form.isSaved ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            fontSize: 13,
            fontWeight: '700',
            color: colors.status.success500,
            marginBottom: 10,
          }}
        >
          Observation créée.
        </Text>
      ) : null}
      <Button label="Créer" onPress={form.save} loading={form.isSaving} />
    </View>
  );
}
