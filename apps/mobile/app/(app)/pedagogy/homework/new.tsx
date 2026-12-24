import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import { AttachmentField } from '@/components/school-life/attachment-field';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { useHomeworkForm, type HomeworkForm } from '@/components/school-life/use-homework-form';
import { FormScreen } from '@/components/ui/form-screen';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { useSubjects } from '@/lib/api/subjects';

const TITLE_MAX = 200;
const INSTRUCTIONS_MAX = 5000;

export default function NewHomeworkScreen() {
  const { t } = useTranslation();
  const [isSending, setSending] = useState(false);
  const form = useHomeworkForm(({ id }) =>
    router.replace({ pathname: '/(app)/pedagogy/homework/[id]', params: { id } }),
  );
  const { texts, errors, change, saveError } = form;

  return (
    <FormScreen contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <ClassAndSubject form={form} />
      <FormField
        label={t('fields.title')}
        required
        value={texts.title}
        onChangeText={change('title')}
        error={errors.title}
        maxLength={TITLE_MAX}
        placeholder={t('homework.titleExample')}
      />
      <FormField
        label={t('homework.instructions')}
        required
        value={texts.instructions}
        onChangeText={change('instructions')}
        error={errors.instructions}
        maxLength={INSTRUCTIONS_MAX}
        multiline
        placeholder={t('homework.instructionsExample')}
      />
      <FormField
        label={t('homework.dueDate')}
        required
        value={texts.dueDate}
        onChangeText={change('dueDate')}
        error={errors.dueDate}
        placeholder={t('fields.dateFormat')}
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
          style={{ fontSize: 13, color: colors.danger, marginBottom: 6 }}
        >
          {t('homework.notSaved', { reason: saveError.message })}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
        <View style={{ flex: 1 }}>
          <Button label={t('common.cancel')} variant="secondary" onPress={() => router.back()} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={t('common.create')}
            onPress={form.save}
            loading={form.isSaving}
            disabled={isSending}
          />
        </View>
      </View>
      <LeaveQuestion isUnsaved={form.isUnsaved} isSaving={form.isSaving} />
    </FormScreen>
  );
}

function ClassAndSubject({ form: { texts, errors, classes, change } }: { form: HomeworkForm }) {
  const { t } = useTranslation();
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
          message={t('fields.classesNotLoaded')}
          onRetry={() => void classes.refetch()}
        />
      ) : (
        <Picker
          label={t('fields.class')}
          required
          value={texts.classId}
          onChange={change('classId')}
          options={classes.options}
          error={errors.classId}
          placeholder={
            isWithoutClass && !classes.isLoading ? t('fields.noClass') : t('fields.chooseClass')
          }
          disabled={isWithoutClass}
        />
      )}
      {subjects.isError && !subjects.data ? (
        <ChoicesNotLoaded
          message={t('fields.subjectsNotLoaded')}
          onRetry={() => void subjects.refetch()}
        />
      ) : (
        <Picker
          label={t('fields.subject')}
          value={texts.subjectId}
          onChange={change('subjectId')}
          options={subjectOptions ?? []}
          placeholder={t('fields.optional')}
        />
      )}
    </>
  );
}
