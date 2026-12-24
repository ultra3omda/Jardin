'use client';

import { schoolYearFrom } from '@ecole-saas/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { createClass, updateClass, type SchoolClass } from '@/lib/api/classes';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const MAX_NAME_LENGTH = 50;
const MAX_LEVEL_LENGTH = 30;
const MISSING = 'À renseigner.';
const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

const classSchema = z.object({
  name: z.string().trim().min(1, MISSING).max(MAX_NAME_LENGTH),
  level: z.string().trim().min(1, MISSING).max(MAX_LEVEL_LENGTH),
  schoolYear: z.string(),
});
type ClassValues = z.infer<typeof classSchema>;

interface Props {
  /** The class to correct. Left out to create one. */
  schoolClass?: SchoolClass;
  /** The year a new class is proposed in. */
  proposedYear: string;
  onClose: () => void;
  onSaved: (saved: SchoolClass) => void;
}

/** Creates a class, or corrects its name, its level and its year. */
export function ClassFormDialog({ schoolClass, proposedYear, onClose, onSaved }: Props) {
  const errorText = useErrorMessage();
  const { isKindergarten, level } = useSchoolTerms();
  const save = useSaveClass(schoolClass, onSaved);
  const { register, handleSubmit, formState } = useForm<ClassValues>({
    resolver: zodResolver(classSchema),
    defaultValues: schoolClass ?? { name: '', level: '', schoolYear: proposedYear },
  });
  const idPrefix = schoolClass ? 'edit' : 'cls';
  const aClass = isKindergarten ? 'le groupe' : 'la classe';

  return (
    <Modal
      open
      title={titleOf(Boolean(schoolClass), isKindergarten)}
      onClose={onClose}
      dismissible={!save.isPending}
    >
      <form
        noValidate
        onSubmit={handleSubmit((values) => save.mutate(values))}
        className="space-y-4"
      >
        <FormField label="Nom" error={formState.errors.name?.message}>
          <Input
            id={`${idPrefix}-name`}
            required
            maxLength={MAX_NAME_LENGTH}
            placeholder={isKindergarten ? 'Papillons' : 'CP-A'}
            {...register('name')}
          />
        </FormField>
        <FormField label={level} error={formState.errors.level?.message}>
          <Input
            id={`${idPrefix}-level`}
            required
            maxLength={MAX_LEVEL_LENGTH}
            placeholder={isKindergarten ? '4 ans' : 'CP'}
            {...register('level')}
          />
        </FormField>
        <FormField
          label="Année scolaire"
          hint={
            schoolClass &&
            'Elle peut changer tant qu’aucune évaluation ni aucune présence n’est enregistrée.'
          }
        >
          <select id={`${idPrefix}-year`} required className={SELECT} {...register('schoolYear')}>
            <YearOptions own={schoolClass?.schoolYear} />
          </select>
        </FormField>
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(save.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            Annuler
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Enregistrement…' : schoolClass ? 'Enregistrer' : `Créer ${aClass}`}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function titleOf(isKnown: boolean, isKindergarten: boolean): string {
  if (isKnown) return isKindergarten ? 'Modifier le groupe' : 'Modifier la classe';
  return isKindergarten ? 'Nouveau groupe' : 'Nouvelle classe';
}

/** The year in progress and the next one, with the year the class already has. */
function YearOptions({ own }: { own?: string }) {
  const current = useCurrentSchoolYear();
  const next = schoolYearFrom(current, 1);
  return (
    <>
      {own && own !== current && own !== next && <option value={own}>{own}</option>}
      <option value={current}>{current} (en cours)</option>
      <option value={next}>{next} (à venir)</option>
    </>
  );
}

function useSaveClass(schoolClass: SchoolClass | undefined, onSaved: Props['onSaved']) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: ClassValues) => {
      const token = requireToken(accessToken);
      return schoolClass ? updateClass(token, schoolClass.id, values) : createClass(token, values);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      // The pupils carry the name of their class.
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      onSaved(saved);
    },
  });
}
