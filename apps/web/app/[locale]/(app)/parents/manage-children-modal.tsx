'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { FormField } from '@/components/crud/form-page';
import { StudentPicker } from '@/components/pickers/student-picker';
import { RelationOptions } from '@/components/students/relation-options';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import {
  createParentRelation,
  deleteParentRelation,
  listParentRelations,
  type ParentRelation,
  type RelationType,
} from '@/lib/api/parent-relations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

/** What the screens show of a link: the file of the child has the address of the parent. */
const LINK_DATA = ['parent-relations', 'student', 'students'];

interface Props {
  parent: { id: string; firstName: string; lastName: string };
  onClose: () => void;
}

/** The children a parent follows. The file of a child offers the same from its side. */
export function ManageChildrenModal({ parent, onClose }: Props) {
  return (
    <Modal
      open
      title={`Enfants de ${parent.firstName} ${parent.lastName}`}
      description="Ce parent voit la fiche, les notes et les absences des enfants rattachés."
      onClose={onClose}
    >
      <div className="space-y-6">
        <Children parent={parent} />
        <AttachChild parentUserId={parent.id} />
      </div>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose}>
          Terminé
        </Button>
      </ModalActions>
    </Modal>
  );
}

function Children({ parent }: Pick<Props, 'parent'>) {
  const [leaving, setLeaving] = useState<ParentRelation | null>(null);
  const { data, isError, refetch } = useResource(
    ['parent-relations', { parentUserId: parent.id }],
    (token) => listParentRelations(token, { parentUserId: parent.id }),
  );
  const tRelation = useTranslations('students.relations');

  if (isError) return <ErrorRetry message="Impossible de charger les enfants." onRetry={refetch} />;
  if (!data) return <Skeleton className="h-16 w-full" />;
  if (data.items.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucun enfant rattaché pour l’instant.</p>;
  }
  return (
    <>
      <ul className="divide-y rounded-md border">
        {data.items.map((link) => (
          <li key={link.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span>
              <span className="font-medium text-navy-900">{nameOf(link)}</span>{' '}
              <span className="text-xs text-muted-foreground">
                {[link.student?.classroom, tRelation(link.relationType)].filter(Boolean).join(', ')}
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              aria-label={`Détacher ${nameOf(link)}`}
              onClick={() => setLeaving(link)}
            >
              Détacher
            </Button>
          </li>
        ))}
      </ul>
      {leaving && (
        <ConfirmAction
          title={`Détacher ${nameOf(leaving)} ?`}
          description={`${parent.firstName} ${parent.lastName} n’aura plus accès à sa fiche, à ses notes ni à ses absences. Vous pourrez rattacher cet enfant de nouveau.`}
          confirmLabel="Détacher"
          destructive
          action={(token) => deleteParentRelation(token, leaving.id)}
          refresh={LINK_DATA}
          done={`Le lien avec ${nameOf(leaving)} est retiré.`}
          onClose={() => setLeaving(null)}
        />
      )}
    </>
  );
}

const nameOf = ({ student }: ParentRelation) => `${student?.firstName} ${student?.lastName}`;

function AttachChild({ parentUserId }: { parentUserId: string }) {
  const errorText = useErrorMessage();
  const [studentId, setStudentId] = useState('');
  const [relationType, setRelationType] = useState<RelationType>('MOTHER');
  const attach = useAttachChild(() => setStudentId(''));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (studentId) attach.mutate({ parentUserId, studentId, relationType });
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t pt-4">
      <FormField label="Enfant à rattacher">
        <StudentPicker value={studentId} onChange={setStudentId} />
      </FormField>
      <FormField label="Lien avec l’enfant">
        <select
          value={relationType}
          onChange={(event) => setRelationType(event.target.value as RelationType)}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <RelationOptions />
        </select>
      </FormField>
      {attach.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(attach.error)}
        </p>
      )}
      <Button type="submit" disabled={!studentId || attach.isPending}>
        {attach.isPending ? 'Enregistrement…' : 'Rattacher'}
      </Button>
    </form>
  );
}

function useAttachChild(onAttached: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (link: Parameters<typeof createParentRelation>[1]) =>
      createParentRelation(requireToken(accessToken), link),
    onSuccess: () => {
      LINK_DATA.forEach((kind) => void queryClient.invalidateQueries({ queryKey: [kind] }));
      onAttached();
    },
  });
}
