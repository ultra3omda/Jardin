'use client';

import { isHexColor, type TenantBrand } from '@ecole-saas/shared';
import { useState, type FormEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ColorInput } from '@/components/ui/color-input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useChangeBranding } from '@/lib/api/branding';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { changedFields } from '@/lib/validation/changed-fields';

import { LogoUploader } from './logo-uploader';

/** `primaryHover` is not offered: nothing is painted with it. */
const COLOURS = [
  ['primaryColor', 'Couleur principale', 'Les boutons et les liens.'],
  ['secondaryColor', 'Couleur secondaire', 'Les boutons et les étiquettes moins importants.'],
  ['emailHeaderColor', 'En-tête des e-mails', 'Le bandeau en haut des e-mails de votre école.'],
] as const satisfies readonly (readonly [keyof TenantBrand, string, string])[];

const NOT_A_COLOUR = 'Écrivez un # suivi de six chiffres ou lettres de A à F, par exemple #0B7A75.';
const BACK_TO_KLASSO = 'Revenir à l’apparence de Klasso';

/** The colours and the pictures of the school. What is saved applies at once. */
export function BrandingForm({ stored }: { stored: TenantBrand }) {
  const [brand, setBrand] = useState(stored);
  const [isChecked, setIsChecked] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const change = useChangeBranding();
  const terms = useSchoolTerms();

  const set = (part: Partial<TenantBrand>) => setBrand((before) => ({ ...before, ...part }));
  const changed = changedFields(stored, brand);

  function submit(event: FormEvent) {
    event.preventDefault();
    setIsChecked(true);
    if (!COLOURS.every(([field]) => isHexColor(brand[field]))) return;
    const changes = Object.fromEntries(changed.map((field) => [field, brand[field]]));
    change.mutate(changes, { onSuccess: setBrand });
  }

  const backToKlasso = () =>
    change.mutate(null, { onSuccess: setBrand, onSettled: () => setIsAsking(false) });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle as="h2">Couleurs</CardTitle>
          <CardDescription>Celles des écrans et des e-mails de votre école.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {COLOURS.map(([field, label, hint]) => (
              <FormField
                key={field}
                label={label}
                hint={hint}
                error={isChecked && !isHexColor(brand[field]) ? NOT_A_COLOUR : null}
              >
                <ColorInput
                  value={brand[field]}
                  onChange={(colour) => set({ [field]: colour })}
                  pickerLabel={`${label} (sélecteur visuel)`}
                />
              </FormField>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Logo et icône</CardTitle>
          <CardDescription>
            {`Des images de 500 Ko au plus. Pas de photo d’${terms.student.toLowerCase()} : tout le monde peut les voir.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <LogoUploader kind="logo" url={brand.logoUrl} onChange={(logoUrl) => set({ logoUrl })} />
          <LogoUploader
            kind="favicon"
            url={brand.faviconUrl}
            onChange={(faviconUrl) => set({ faviconUrl })}
          />
        </CardContent>
      </Card>

      <NotSaved what="L’apparence de votre école n’a pas changé." error={change.error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={change.isPending}
          onClick={() => setIsAsking(true)}
        >
          {BACK_TO_KLASSO}
        </Button>
        <p role="status" className="text-sm text-ink-500">
          {change.isSuccess &&
            changed.length === 0 &&
            'L’apparence de votre école est enregistrée.'}
        </p>
      </div>
      <ConfirmDialog
        open={isAsking}
        title={`${BACK_TO_KLASSO} ?`}
        description="Les couleurs, le logo et l’icône de votre école sont retirés, pour tout le monde. Il faudra les choisir de nouveau pour les retrouver."
        confirmLabel={BACK_TO_KLASSO}
        destructive
        loading={change.isPending}
        onConfirm={backToKlasso}
        onCancel={() => setIsAsking(false)}
      />
    </form>
  );
}
