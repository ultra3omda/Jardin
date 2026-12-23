import { FormField, Picker } from '@klasso/ui-mobile';
import { activityCategories } from '@/lib/api/activities';
import type { useClassChoices } from '@/lib/api/class-choices';
import { ChoicesNotLoaded } from './choices-not-loaded';
import type { ActivityForm } from './use-activity-form';

const NO_CLASS = { value: '', label: 'Aucune classe' };

const NAME_MAX = 160;
const LOCATION_MAX = 160;
const DESCRIPTION_MAX = 2000;

interface ActivityFieldsProps {
  form: ActivityForm;
  classes: ReturnType<typeof useClassChoices>;
}

export function ActivityFields({ form, classes }: ActivityFieldsProps) {
  const { texts, errors, change } = form;
  return (
    <>
      <FormField
        label="Nom"
        required
        value={texts.name}
        onChangeText={change('name')}
        error={errors.name}
        maxLength={NAME_MAX}
        placeholder="Atelier peinture"
      />
      <Picker
        label="Catégorie"
        value={texts.category}
        onChange={change('category')}
        options={activityCategories()}
      />
      <FormField
        label="Date"
        value={texts.day}
        onChangeText={change('day')}
        error={errors.day}
        hint="Laissez vide si elle n'est pas encore fixée."
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      {texts.day ? (
        <FormField
          label="Heure"
          value={texts.time}
          onChangeText={change('time')}
          error={errors.time}
          placeholder="14:30"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      ) : null}
      <FormField
        label="Durée (minutes)"
        value={texts.duration}
        onChangeText={change('duration')}
        error={errors.duration}
        placeholder="45"
        keyboardType="number-pad"
      />
      {classes.isError ? (
        <ChoicesNotLoaded
          message="Les classes n'ont pas pu être chargées."
          onRetry={() => void classes.refetch()}
        />
      ) : (
        <Picker
          label="Classe"
          value={texts.classId}
          onChange={change('classId')}
          options={[NO_CLASS, ...classes.options]}
        />
      )}
      <FormField
        label="Lieu"
        value={texts.location}
        onChangeText={change('location')}
        maxLength={LOCATION_MAX}
        placeholder="Salle d'éveil"
      />
      <FormField
        label="Description"
        value={texts.description}
        onChangeText={change('description')}
        maxLength={DESCRIPTION_MAX}
        multiline
      />
    </>
  );
}
