import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { ACTIVITY_CATEGORIES } from '@/lib/api/activities';
import type { useClassChoices } from '@/lib/api/class-choices';
import type { ActivityForm } from './use-activity-form';

const NO_CLASS = { value: '', label: 'Aucune classe' };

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
        placeholder="Atelier peinture"
      />
      <Picker
        label="Catégorie"
        value={texts.category}
        onChange={change('category')}
        options={ACTIVITY_CATEGORIES}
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
        <View style={{ marginBottom: 14, gap: 8 }}>
          <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.status.danger500 }}>
            Les classes n&apos;ont pas pu être chargées.
          </Text>
          <Button label="Réessayer" variant="secondary" onPress={() => void classes.refetch()} />
        </View>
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
        placeholder="Salle d'éveil"
      />
      <FormField
        label="Description"
        value={texts.description}
        onChangeText={change('description')}
        multiline
      />
    </>
  );
}
