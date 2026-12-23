import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { AttachmentField } from '@/components/school-life/attachment-field';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { useHomeworkForm, type HomeworkForm } from '@/components/school-life/use-homework-form';
import { useSubjects } from '@/lib/api/subjects';

const TITLE_MAX = 200;
const INSTRUCTIONS_MAX = 5000;

export default function NewHomeworkScreen() {
  const [isSending, setSending] = useState(false);
  const form = useHomeworkForm(({ id }) =>
    router.replace({ pathname: '/(app)/pedagogy/homework/[id]', params: { id } }),
  );
  const { texts, errors, change, saveError } = form;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <ClassAndSubject form={form} />
      <FormField
        label="Titre"
        required
        value={texts.title}
        onChangeText={change('title')}
        error={errors.title}
        maxLength={TITLE_MAX}
        placeholder="Exercices p.42"
      />
      <FormField
        label="Consigne"
        required
        value={texts.instructions}
        onChangeText={change('instructions')}
        error={errors.instructions}
        maxLength={INSTRUCTIONS_MAX}
        multiline
        placeholder="Ce que l'élève doit faire…"
      />
      <FormField
        label="Échéance"
        required
        value={texts.dueDate}
        onChangeText={change('dueDate')}
        error={errors.dueDate}
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <AttachmentField
        address={texts.attachmentUrl}
        onChange={change('attachmentUrl')}
        isSending={isSending}
        onSending={setSending}
      />

      {saveError ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.status.danger500, marginBottom: 6 }}
        >
          Le devoir n&apos;est pas enregistré. {saveError.message}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
        <View style={{ flex: 1 }}>
          <Button label="Annuler" variant="secondary" onPress={() => router.back()} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Créer" onPress={form.save} loading={form.isSaving} disabled={isSending} />
        </View>
      </View>
    </ScrollView>
  );
}

function ClassAndSubject({ form: { texts, errors, classes, change } }: { form: HomeworkForm }) {
  const subjects = useSubjects();
  const subjectOptions = subjects.data?.items.map(({ id, name, emoji }) => ({
    value: id,
    label: [emoji, name].filter(Boolean).join(' '),
  }));
  const isWithoutClass = classes.options.length === 0;

  return (
    <>
      {classes.isError ? (
        <ChoicesNotLoaded
          message="Les classes n'ont pas pu être chargées."
          onRetry={() => void classes.refetch()}
        />
      ) : (
        <Picker
          label="Classe"
          required
          value={texts.classId}
          onChange={change('classId')}
          options={classes.options}
          error={errors.classId}
          placeholder={
            isWithoutClass && !classes.isLoading ? 'Aucune classe' : 'Choisir une classe…'
          }
          disabled={isWithoutClass}
        />
      )}
      {subjects.isError && !subjects.data ? (
        <ChoicesNotLoaded
          message="Les matières n'ont pas pu être chargées."
          onRetry={() => void subjects.refetch()}
        />
      ) : (
        <Picker
          label="Matière"
          value={texts.subjectId}
          onChange={change('subjectId')}
          options={subjectOptions ?? []}
          placeholder="Facultatif"
        />
      )}
    </>
  );
}
