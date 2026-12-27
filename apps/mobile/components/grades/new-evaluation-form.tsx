import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, Notice, Picker, Text } from '@klasso/ui-mobile';
import { LeaveQuestion } from '@/components/ui/leave-question';
import type { ClassSummary } from '@/lib/api/classes';
import type { GradePeriod } from '@/lib/api/grade-periods';
import type { Subject } from '@/lib/api/subjects';
import { useYearlyChoices } from '@/lib/grades/school-terms';
import { useNewEvaluation } from '@/lib/grades/use-new-evaluation';

const MAX_TITLE_LENGTH = 120;

interface NewEvaluationFormProps {
  classes: ClassSummary[];
  subjects: Subject[];
  periods: GradePeriod[];
  onCreated: (evaluationId: string) => void;
  onCancel: () => void;
}

export function NewEvaluationForm({ subjects, onCancel, ...props }: NewEvaluationFormProps) {
  const { t } = useTranslation();
  const form = useNewEvaluation(props);
  const { values, problems, change, refusal } = form;

  return (
    <>
      <ClassAndTerm form={form} classes={props.classes} />
      <Picker
        label={t('fields.subject')}
        required
        value={values.subjectId}
        onChange={(subjectId) => change({ subjectId })}
        options={subjects.map(({ id, name, emoji }) => ({
          value: id,
          label: emoji ? `${emoji} ${name}` : name,
        }))}
        error={problems.subjectId}
        placeholder={subjects.length ? t('fields.chooseSubject') : t('fields.noSubject')}
        disabled={subjects.length === 0}
      />
      <Details form={form} />
      {refusal ? (
        <Notice role="negative" accessibilityRole="alert" style={{ marginBottom: 16 }}>
          {refusal}
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t('common.create')} onPress={form.submit} loading={form.isSaving} />
        </View>
      </View>
      <LeaveQuestion isUnsaved={form.isUnsaved} isSaving={form.isSaving} />
    </>
  );
}

type Form = ReturnType<typeof useNewEvaluation>;

function Details({ form: { values, problems, dateHint, change } }: { form: Form }) {
  const { t } = useTranslation();
  return (
    <>
      <FormField
        label={t('fields.title')}
        required
        value={values.title}
        onChangeText={(title) => change({ title })}
        error={problems.title}
        placeholder={t('evaluations.titleExample')}
        maxLength={MAX_TITLE_LENGTH}
      />
      <FormField
        label={t('fields.date')}
        required
        value={values.date}
        onChangeText={(date) => change({ date })}
        error={problems.date}
        hint={dateHint}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <FormField
        label={t('evaluations.scale')}
        required
        value={values.maxScore}
        onChangeText={(maxScore) => change({ maxScore })}
        error={problems.maxScore}
        keyboardType="decimal-pad"
      />
    </>
  );
}

interface ClassAndTermProps {
  form: Form;
  classes: ClassSummary[];
}

/** The class decides which terms there are: those of its school year that are still open. */
function ClassAndTerm({
  form: { values, problems, openTerms, change },
  classes,
}: ClassAndTermProps) {
  const { t } = useTranslation();
  const choices = useYearlyChoices();
  const hasNoTerm = values.classId !== '' && openTerms.length === 0;
  const noTermText = hasNoTerm ? t('evaluations.noOpenTerm') : t('evaluations.classFirst');

  return (
    <>
      <Picker
        label={t('fields.class')}
        required
        value={values.classId}
        onChange={(classId) => change({ classId })}
        options={choices.ofClasses(classes)}
        error={problems.classId}
        placeholder={classes.length ? t('fields.chooseClass') : t('fields.noClass')}
        disabled={classes.length === 0}
      />
      <Picker
        label={t('fields.term')}
        required
        value={values.gradePeriodId}
        onChange={(gradePeriodId) => change({ gradePeriodId })}
        options={choices.ofTerms(openTerms)}
        error={problems.gradePeriodId}
        placeholder={openTerms.length ? t('fields.chooseTerm') : noTermText}
        disabled={openTerms.length === 0}
      />
      {hasNoTerm ? (
        <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
          {t('evaluations.noOpenTermHelp')}
        </Text>
      ) : null}
    </>
  );
}
