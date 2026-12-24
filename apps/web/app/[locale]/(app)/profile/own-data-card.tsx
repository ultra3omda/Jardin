'use client';

import { Download, Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useExportOwnData } from '@/lib/api/profile';
import type { UserRole } from '@/lib/auth/types';

import { DeleteAccountDialog } from './delete-account-dialog';
import { ownDataText } from './own-data-text';

/** What the law gives somebody over their data: a copy, and the end of their account. */
export function OwnDataCard({ accessToken, role }: { accessToken: string; role: UserRole }) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Mes données</CardTitle>
        <CardDescription>
          Téléchargez les données que Klasso garde sur vous, ou supprimez votre compte.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ExportOwnData role={role} />
        <section aria-labelledby="delete-account" className="space-y-2">
          <h3 id="delete-account" className="text-sm font-medium text-rose-700">
            Suppression du compte
          </h3>
          <p className="text-sm text-muted-foreground">
            Vos appareils seront déconnectés et vous ne pourrez plus entrer dans Klasso.
          </p>
          <Button variant="outline" onClick={() => setIsDeleteOpen(true)}>
            <Trash2 className="me-2 h-4 w-4" aria-hidden="true" />
            Supprimer mon compte
          </Button>
          <DeleteAccountDialog
            open={isDeleteOpen}
            accessToken={accessToken}
            onClose={() => setIsDeleteOpen(false)}
          />
        </section>
      </CardContent>
    </Card>
  );
}

function ExportOwnData({ role }: { role: UserRole }) {
  const { mutate, data: fileName, error, isPending } = useExportOwnData();
  const { holds, elsewhere } = ownDataText(role);
  const Icon = isPending ? Loader2 : Download;

  return (
    <section aria-labelledby="own-data" className="space-y-2">
      <h3 id="own-data" className="text-sm font-medium">
        Télécharger mes données
      </h3>
      <p className="text-sm text-muted-foreground">
        Un fichier avec {holds}. {elsewhere}
      </p>
      <NotSaved what="Vos données ne sont pas téléchargées." error={error} />
      <Button variant="outline" onClick={() => mutate()} disabled={isPending}>
        <Icon className={`me-2 h-4 w-4 ${isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
        Télécharger mes données
      </Button>
      <p role="status" className="text-sm text-ink-500">
        {fileName && `Vos données sont dans le fichier ${fileName}.`}
      </p>
    </section>
  );
}
