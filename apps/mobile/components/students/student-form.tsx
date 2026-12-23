import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import {
  Button,
  FormField,
  Picker,
  colors,
  type PickerOption,
} from '@klasso/ui-mobile';
import { useMyClasses } from '@/lib/api/classes';
import { ParentPicker } from '@/components/students/parent-picker';
import { RemotePicker } from '@/components/students/remote-picker';
import {
  createStudent,
  updateStudent,
  type CreateStudentInput,
  type StudentSummary,
} from '@/lib/api/students';

/**
 * Formulaire élève partagé (création + édition), réservé à l'admin.
 * Reprend le parcours web : parent obligatoire à la création (picker recherchable),
 * classe obligatoire (picker), identité + santé light. Pas de react-hook-form côté
 * mobile — état local + validation simple suffisent pour ce périmètre.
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

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface FormState {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: string;
  classId: string;
  enrollmentDate: string;
  parentEmail: string;
  parentRelationType: string;
  siblingsCount: string;
  addressLine: string;
  city: string;
  medicalNotes: string;
}

function initialState(s?: StudentSummary): FormState {
  return {
    firstName: s?.firstName ?? '',
    lastName: s?.lastName ?? '',
    dateOfBirth: s?.dateOfBirth?.slice(0, 10) ?? '',
    sex: s?.sex ?? '',
    classId: s?.classId ?? '',
    enrollmentDate: s?.enrollmentDate?.slice(0, 10) ?? '',
    parentEmail: s?.parentEmail ?? '',
    parentRelationType: 'MOTHER',
    siblingsCount: s ? String(s.siblingsCount) : '0',
    addressLine: s?.addressLine ?? '',
    city: s?.city ?? '',
    medicalNotes: s?.medicalNotes ?? '',
  };
}

interface StudentFormProps {
  mode: 'create' | 'edit';
  student?: StudentSummary;
  onSuccess: (s: StudentSummary) => void;
  onCancel: () => void;
}

export function StudentForm({ mode, student, onSuccess, onCancel }: StudentFormProps) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initialState(student));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  // Admin → toutes les classes (mine=false) ; le picker liste tout le tenant.
  const classesQuery = useMyClasses(false);
  const classes = classesQuery.data;

  const classOptions = useMemo<PickerOption[]>(
    () => (classes ?? []).map((c) => ({ value: c.id, label: c.name, hint: c.level })),
    [classes],
  );

  const mutation = useMutation({
    mutationFn: (payload: Omit<CreateStudentInput, 'parentEmail' | 'parentRelationType'>) => {
      const picked = (classes ?? []).find((c) => c.id === payload.classId);
      const body = { ...payload, classroom: picked?.name };
      return mode === 'create'
        ? createStudent({
            ...body,
            parentEmail: form.parentEmail,
            parentRelationType: form.parentRelationType as CreateStudentInput['parentRelationType'],
          })
        : updateStudent(student!.id, body);
    },
    onSuccess: (s) => {
      void qc.invalidateQueries({ queryKey: ['students'] });
      if (student) void qc.invalidateQueries({ queryKey: ['student', student.id] });
      onSuccess(s);
    },
  });

  function validate(): boolean {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.firstName.trim()) e.firstName = 'Prénom requis';
    if (!form.lastName.trim()) e.lastName = 'Nom requis';
    if (!DATE_RE.test(form.dateOfBirth)) e.dateOfBirth = 'Format AAAA-MM-JJ';
    if (!form.sex) e.sex = 'Sexe requis';
    if (!form.classId) e.classId = 'Classe requise';
    if (mode === 'create' && !form.parentEmail) e.parentEmail = 'Parent requis';
    if (form.enrollmentDate && !DATE_RE.test(form.enrollmentDate))
      e.enrollmentDate = 'Format AAAA-MM-JJ';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function submit() {
    if (!validate()) return;
    const siblings = parseInt(form.siblingsCount, 10);
    mutation.mutate({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      dateOfBirth: form.dateOfBirth,
      sex: form.sex as 'M' | 'F',
      classId: form.classId,
      enrollmentDate: form.enrollmentDate || undefined,
      siblingsCount: Number.isFinite(siblings) ? siblings : 0,
      addressLine: form.addressLine || undefined,
      city: form.city || undefined,
      medicalNotes: form.medicalNotes || undefined,
    });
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
      <RemotePicker
        label="Classe"
        required
        value={form.classId}
        onChange={(v) => set('classId', v)}
        source={classesQuery}
        options={classOptions}
        error={errors.classId}
        placeholder="Choisir une classe…"
        emptyPlaceholder="Aucune classe"
        emptyText="Aucune classe ne correspond."
        loadError="Impossible de charger les classes."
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
        hint="Allergies, traitements légers. Accès tracé (RGPD)."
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
