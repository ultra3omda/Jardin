import { Text, View } from 'react-native';

import { Button, FormField, Picker, colors } from '@klasso/ui-mobile';
import type { ClassSummary } from '@/lib/api/classes';
import type { GradePeriod } from '@/lib/api/grade-periods';
import type { Subject } from '@/lib/api/subjects';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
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
  const form = useNewEvaluation(props);
  const { values, problems, change, refusal } = form;

  return (
    <>
      <ClassAndTerm form={form} classes={props.classes} />
      <Picker
        label="Matière"
        required
        value={values.subjectId}
        onChange={(subjectId) => change({ subjectId })}
        options={subjects.map(({ id, name, emoji }) => ({
          value: id,
          label: emoji ? `${emoji} ${name}` : name,
        }))}
        error={problems.subjectId}
        placeholder={subjects.length ? 'Choisir une matière…' : 'Aucune matière'}
        disabled={subjects.length === 0}
      />
      <Details form={form} />
      {refusal ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: PROBLEM_TEXT, marginBottom: 12 }}
        >
          {refusal}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label="Annuler" variant="secondary" onPress={onCancel} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Créer" onPress={form.submit} loading={form.isSaving} />
        </View>
      </View>
    </>
  );
}

type Form = ReturnType<typeof useNewEvaluation>;

function Details({ form: { values, problems, dateHint, change } }: { form: Form }) {
  return (
    <>
      <FormField
        label="Titre"
        required
        value={values.title}
        onChangeText={(title) => change({ title })}
        error={problems.title}
        placeholder="Contrôle n°1"
        maxLength={MAX_TITLE_LENGTH}
      />
      <FormField
        label="Date"
        required
        value={values.date}
        onChangeText={(date) => change({ date })}
        error={problems.date}
        hint={dateHint}
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <FormField
        label="Barème (note max)"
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
  const choices = useYearlyChoices();
  const hasNoTerm = values.classId !== '' && openTerms.length === 0;
  const noTermText = hasNoTerm ? 'Aucune période ouverte' : "Choisissez d'abord la classe";

  return (
    <>
      <Picker
        label="Classe"
        required
        value={values.classId}
        onChange={(classId) => change({ classId })}
        options={choices.ofClasses(classes)}
        error={problems.classId}
        placeholder={classes.length ? 'Choisir une classe…' : 'Aucune classe'}
        disabled={classes.length === 0}
      />
      <Picker
        label="Période"
        required
        value={values.gradePeriodId}
        onChange={(gradePeriodId) => change({ gradePeriodId })}
        options={choices.ofTerms(openTerms)}
        error={problems.gradePeriodId}
        placeholder={openTerms.length ? 'Choisir une période…' : noTermText}
        disabled={openTerms.length === 0}
      />
      {hasNoTerm ? (
        <Text style={{ fontSize: 12, color: colors.ink[700], marginBottom: 12 }}>
          Cette classe n&apos;a aucune période ouverte. La direction peut en créer une ou en rouvrir
          une depuis le site.
        </Text>
      ) : null}
    </>
  );
}
