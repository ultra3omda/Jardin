'use client';

import { schoolYearFrom } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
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
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const MAX_NAME_LENGTH = 50;
const MAX_LEVEL_LENGTH = 30;
const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

const classSchema = z.object({
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  level: z.string().trim().min(1).max(MAX_LEVEL_LENGTH),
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
  const t = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const errorText = useErrorMessage();
  const save = useSaveClass(schoolClass, onSaved);
  const { register, handleSubmit, formState } = useForm<ClassValues>({
    resolver: useSchemaResolver(classSchema),
    defaultValues: schoolClass ?? { name: '', level: '', schoolYear: proposedYear },
  });
  const idPrefix = schoolClass ? 'edit' : 'cls';

  return (
    <Modal
      open
      title={t(schoolClass ? 'editTitle' : 'new')}
      onClose={onClose}
      dismissible={!save.isPending}
    >
      <form
        noValidate
        onSubmit={handleSubmit((values) => save.mutate(values))}
        className="space-y-4"
      >
        <FormField label={tField('name')} error={formState.errors.name?.message}>
          <Input
            id={`${idPrefix}-name`}
            required
            maxLength={MAX_NAME_LENGTH}
            placeholder={t('nameExample')}
            {...register('name')}
          />
        </FormField>
        <FormField label={tField('level')} error={formState.errors.level?.message}>
          <Input
            id={`${idPrefix}-level`}
            required
            maxLength={MAX_LEVEL_LENGTH}
            placeholder={t('levelExample')}
            {...register('level')}
          />
        </FormField>
        <FormField label={tField('schoolYear')} hint={schoolClass && t('yearHint')}>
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
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? tCommon('saving') : schoolClass ? tCommon('save') : t('createThis')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/** The year in progress and the next one, with the year the class already has. */
function YearOptions({ own }: { own?: string }) {
  const t = useTranslations('classes');
  const current = useCurrentSchoolYear();
  const next = schoolYearFrom(current, 1);
  return (
    <>
      {own && own !== current && own !== next && <option value={own}>{own}</option>}
      <option value={current}>{t('currentYear', { year: current })}</option>
      <option value={next}>{t('nextYear', { year: next })}</option>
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
