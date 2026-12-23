'use client';

import { useEffect, useRef } from 'react';

import { CopyLink } from '@/components/admin/copy-link';
import { SchoolAddresses } from '@/components/admin/school-addresses';
import { SchoolSection } from '@/components/admin/school-section';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import type { InviteSummary } from '@/lib/api/admin-tenants';
import { formatEventDay } from '@/lib/ui/format-day';

interface SchoolCreatedProps {
  school: { name: string; slug: string };
  /** Null when it will leave later on its own. */
  invite: InviteSummary | null;
  /** What became of the invitation. */
  news: string;
  next: { label: string; href: string };
  onCreateAnother: () => void;
}

/** Takes the place of the form: what is left to do for the school to open. */
export function SchoolCreated({ school, invite, news, next, onCreateAnother }: SchoolCreatedProps) {
  const top = useRef<HTMLDivElement>(null);
  // The button that was pressed is gone: start reading from the title.
  useEffect(() => top.current?.focus(), []);

  return (
    <div ref={top} tabIndex={-1} className="space-y-6 focus:outline-none">
      <PageHeader
        title={`L'école « ${school.name} » est créée`}
        description="Elle ouvrira dès que son directeur aura répondu à l'invitation."
      />
      <SchoolSection title="Invitation du directeur">
        <p className="text-sm">{news}</p>
        {invite && (
          <CopyLink
            label="Lien d'invitation du directeur"
            url={invite.url}
            note={`Valable jusqu'au ${formatEventDay(invite.expiresAt)}. Ne le donnez qu'à cette personne.`}
          />
        )}
      </SchoolSection>
      <SchoolAddresses slug={school.slug} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCreateAnother}>
          Créer une autre école
        </Button>
        <Button asChild variant="accent">
          <Link href={next.href}>{next.label}</Link>
        </Button>
      </div>
    </div>
  );
}

/** Whether the e-mail left, and what to do when it did not. */
export function invitationNews(email: string, emailSent: boolean): string {
  return emailSent
    ? `L'invitation est partie à ${email}.`
    : `L'e-mail d'invitation n'est pas parti. Transmettez vous-même ce lien à ${email}.`;
}
