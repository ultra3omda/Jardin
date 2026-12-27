import { useTranslation } from 'react-i18next';

import { FormField, Picker } from '@klasso/ui-mobile';
import { activityCategories } from '@/lib/api/activities';
import type { useClassChoices } from '@/lib/api/class-choices';
import { ChoicesNotLoaded } from './choices-not-loaded';
import type { ActivityForm } from './use-activity-form';

const NAME_MAX = 160;
const LOCATION_MAX = 160;
const DESCRIPTION_MAX = 2000;

interface ActivityFieldsProps {
  form: ActivityForm;
  classes: ReturnType<typeof useClassChoices>;
}

/** The day, the hour once there is a day, and how long it lasts. */
function WhenFields({ form: { texts, errors, change } }: { form: ActivityForm }) {
  const { t } = useTranslation();
  return (
    <>
      <FormField
        label={t('fields.date')}
        value={texts.day}
        onChangeText={change('day')}
        error={errors.day}
        hint={t('activities.dateHint')}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      {texts.day ? (
        <FormField
          label={t('fields.time')}
          value={texts.time}
          onChangeText={change('time')}
          error={errors.time}
          placeholder="14:30"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      ) : null}
      <FormField
        label={t('fields.duration')}
        value={texts.duration}
        onChangeText={change('duration')}
        error={errors.duration}
        placeholder="45"
        keyboardType="number-pad"
      />
    </>
  );
}

export function ActivityFields({ form, classes }: ActivityFieldsProps) {
  const { t } = useTranslation();
  const { texts, errors, change } = form;
  return (
    <>
      <FormField
        label={t('fields.name')}
        required
        value={texts.name}
        onChangeText={change('name')}
        error={errors.name}
        maxLength={NAME_MAX}
        placeholder={t('activities.nameExample')}
      />
      <Picker
        label={t('fields.category')}
        value={texts.category}
        onChange={change('category')}
        options={activityCategories()}
      />
      <WhenFields form={form} />
      {classes.isError ? (
        <ChoicesNotLoaded
          message={t('fields.classesNotLoaded')}
          onRetry={() => void classes.refetch()}
        />
      ) : (
        <Picker
          label={t('fields.class')}
          value={texts.classId}
          onChange={change('classId')}
          options={[{ value: '', label: t('fields.noClass') }, ...classes.options]}
        />
      )}
      <FormField
        label={t('fields.place')}
        value={texts.location}
        onChangeText={change('location')}
        maxLength={LOCATION_MAX}
        placeholder={t('activities.placeExample')}
      />
      <FormField
        label={t('fields.description')}
        value={texts.description}
        onChangeText={change('description')}
        maxLength={DESCRIPTION_MAX}
        multiline
      />
    </>
  );
}
