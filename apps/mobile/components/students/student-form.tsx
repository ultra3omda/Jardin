import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import {
  Button,
  FormField,
  Picker,
  colors,
  type PickerOption,
} from '@klasso/ui-mobile';
import { ClassPicker } from '@/components/students/class-picker';
import { ParentPicker } from '@/components/students/parent-picker';
import {
  changesOf,
  errorsOf,
  toNewStudent,
  valuesOf,
  type StudentFormErrors,
  type StudentFormValues,
} from '@/components/students/student-form-values';
import { createStudent, updateStudent, type StudentFile } from '@/lib/api/students';

/**
 * Formulaire élève partagé (création + édition), réservé à l'admin.
 * Reprend le parcours web : parent et classe obligatoires à la création (pickers
 * recherchables), identité + santé light. Pas de react-hook-form côté mobile — état
 * local + validation simple suffisent pour ce périmètre.
 */
const SEX_OPTIONS: PickerOption[] = [
  { value: 'M', label: 'Masculin' },
  { value: 'F', label: 'Féminin' },
];

const RELATION_OPTIONS: PickerOption[] = [
  { value: 'MOTHER', label: 'Mère' },
  { value: 'FATHER', label: 'Père' },
  { value: 'LEGAL_GUARDIAN', label: 'Tuteur légal' },
  { value: 'OTHER', label: 'Autre' },
];

interface StudentFormProps {
  mode: 'create' | 'edit';
  student?: StudentFile;
  onSuccess: (s: StudentFile) => void;
  onCancel: () => void;
}

export function StudentForm({ mode, student, onSuccess, onCancel }: StudentFormProps) {
  const qc = useQueryClient();
  const [form, setForm] = useState<StudentFormValues>(() => valuesOf(student));
  const [errors, setErrors] = useState<StudentFormErrors>({});

  const set = <K extends keyof StudentFormValues>(key: K, value: StudentFormValues[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const mutation = useMutation({
    mutationFn: async (): Promise<StudentFile> => {
      if (!student) return createStudent(toNewStudent(form));
      const changes = changesOf(valuesOf(student), form);
      return Object.keys(changes).length > 0 ? updateStudent(student.id, changes) : student;
    },
    onSuccess: (s) => {
      // The number of pupils of the classes follows.
      ['students', 'classes'].forEach((kind) => void qc.invalidateQueries({ queryKey: [kind] }));
      if (student) void qc.invalidateQueries({ queryKey: ['student', student.id] });
      onSuccess(s);
    },
  });

  function submit() {
    const found = errorsOf(form, mode);
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <SectionTitle>Identité</SectionTitle>
      <FormField
        label="Prénom"
        required
        value={form.firstName}
        onChangeText={(v) => set('firstName', v)}
        error={errors.firstName}
        placeholder="Alice"
      />
      <FormField
        label="Nom"
        required
        value={form.lastName}
        onChangeText={(v) => set('lastName', v)}
        error={errors.lastName}
        placeholder="Ben Salem"
      />
      <FormField
        label="Date de naissance"
        required
        value={form.dateOfBirth}
        onChangeText={(v) => set('dateOfBirth', v)}
        error={errors.dateOfBirth}
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <Picker
        label="Sexe"
        required
        value={form.sex}
        onChange={(v) => set('sex', v)}
        options={SEX_OPTIONS}
        error={errors.sex}
        placeholder="Sélectionner…"
      />

      <SectionTitle>Scolarité</SectionTitle>
      <ClassPicker
        value={form.classId}
        onChange={(v) => set('classId', v)}
        presentId={student?.classId}
        canBeEmpty={mode === 'edit'}
        error={errors.classId}
      />
      <FormField
        label="Date d'inscription"
        value={form.enrollmentDate}
        onChangeText={(v) => set('enrollmentDate', v)}
        error={errors.enrollmentDate}
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />

      <SectionTitle>Famille & contact</SectionTitle>
      {mode === 'create' ? (
        <>
          <ParentPicker
            value={form.parentEmail}
            onChange={(v) => set('parentEmail', v)}
            error={errors.parentEmail}
          />
          <Picker
            label="Lien de parenté"
            value={form.parentRelationType}
            onChange={(v) => set('parentRelationType', v)}
            options={RELATION_OPTIONS}
          />
        </>
      ) : (
        // Read only: saving another address here would not move the access to the pupil.
        <FormField
          label="Email du parent / tuteur"
          value={form.parentEmail}
          editable={false}
          hint="Le parent se change sur le site web, depuis la fiche de l'élève."
        />
      )}
      <FormField
        label="Nombre de frères / sœurs"
        value={form.siblingsCount}
        onChangeText={(v) => set('siblingsCount', v.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
      />
      <FormField
        label="Adresse"
        value={form.addressLine}
        onChangeText={(v) => set('addressLine', v)}
      />
      <FormField label="Ville" value={form.city} onChangeText={(v) => set('city', v)} />

      <SectionTitle>Santé (données sensibles)</SectionTitle>
      <FormField
        label="Notes médicales"
        value={form.medicalNotes}
        onChangeText={(v) => set('medicalNotes', v)}
        multiline
        hint="Allergies, traitements légers. Chaque modification est enregistrée."
      />

      {mutation.error ? (
        <Text style={{ fontSize: 13, color: colors.status.danger500, marginBottom: 12 }}>
          Erreur : {(mutation.error as Error).message}
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        <View style={{ flex: 1 }}>
          <Button label="Annuler" variant="secondary" onPress={onCancel} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={mode === 'create' ? "Créer l'élève" : 'Enregistrer'}
            onPress={submit}
            loading={mutation.isPending}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1,
        color: colors.ink[300],
        marginTop: 12,
        marginBottom: 10,
      }}
    >
      {children}
    </Text>
  );
}
