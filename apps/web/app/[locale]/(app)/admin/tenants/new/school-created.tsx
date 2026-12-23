'use client';

import { useEffect, useRef } from 'react';

import { CopyLink } from '@/components/admin/copy-link';
import { SchoolAddresses } from '@/components/admin/school-addresses';
import { SchoolSection } from '@/components/admin/school-section';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import type { CreateTenantResponse } from '@/lib/api/admin-tenants';
import { formatEventDay } from '@/lib/ui/format-day';

interface SchoolCreatedProps {
  response: CreateTenantResponse;
  /** The address of the director, and whether an e-mail was wanted. */
  email: string;
  wantsEmail: boolean;
  onCreateAnother: () => void;
}

/** Takes the place of the form: what is left to do for the school to open. */
export function SchoolCreated({
  response,
  email,
  wantsEmail,
  onCreateAnother,
}: SchoolCreatedProps) {
  const { tenant, invite } = response;
  const top = useRef<HTMLDivElement>(null);
  // The button that was pressed is gone: start reading from the title.
  useEffect(() => top.current?.focus(), []);

  return (
    <div ref={top} tabIndex={-1} className="space-y-6 focus:outline-none">
      <PageHeader
        title={`L'école « ${tenant.name} » est créée`}
        description="Elle ouvrira dès que son directeur aura répondu à l'invitation."
      />
      <SchoolSection title="Invitation du directeur">
        <p className="text-sm">{invitationNews(response, email, wantsEmail)}</p>
        {invite && (
          <CopyLink
            label="Lien d'invitation du directeur"
            url={invite.url}
            note={`Valable jusqu'au ${formatEventDay(invite.expiresAt)}. Ne le donnez qu'à cette personne.`}
          />
        )}
      </SchoolSection>
      <SchoolAddresses slug={tenant.slug} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCreateAnother}>
          Créer une autre école
        </Button>
        <Button asChild variant="accent">
          <Link href={`/admin/tenants/${tenant.id}`}>Voir la fiche de l&apos;école</Link>
        </Button>
      </div>
    </div>
  );
}

function invitationNews(
  { tenant, invite, inviteEmailSent }: CreateTenantResponse,
  email: string,
  wantsEmail: boolean,
): string {
  if (!invite) {
    return `L'adresse ${tenant.customDomain} est en cours de création. L'invitation partira à ${email} dès qu'elle fonctionnera.`;
  }
  if (inviteEmailSent) return `L'invitation est partie à ${email}.`;
  return wantsEmail
    ? `L'e-mail d'invitation n'est pas parti. Transmettez vous-même ce lien à ${email}.`
    : `Transmettez ce lien à ${email} : aucun e-mail n'a été envoyé.`;
}
