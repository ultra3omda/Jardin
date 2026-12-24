'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';

import { CopyLink } from '@/components/admin/copy-link';
import { ltr } from '@/components/admin/left-to-right';
import { SchoolAddresses } from '@/components/admin/school-addresses';
import { SchoolSection } from '@/components/admin/school-section';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import type { InviteSummary } from '@/lib/api/admin-tenants';
import { useFormats } from '@/lib/i18n/use-formats';

interface SchoolCreatedProps {
  school: { name: string; slug: string };
  /** Null when it will leave later on its own. */
  invite: InviteSummary | null;
  /** What became of the invitation. */
  news: ReactNode;
  next: { label: string; href: string };
  onCreateAnother: () => void;
}

/** Takes the place of the form: what is left to do for the school to open. */
export function SchoolCreated({ school, invite, news, next, onCreateAnother }: SchoolCreatedProps) {
  const t = useTranslations('schools');
  const { dayOf } = useFormats();
  const top = useRef<HTMLDivElement>(null);
  // The button that was pressed is gone: start reading from the title.
  useEffect(() => top.current?.focus(), []);

  return (
    <div ref={top} tabIndex={-1} className="space-y-6 focus:outline-none">
      <PageHeader
        title={t('created.title', { name: school.name })}
        description={t('created.text')}
      />
      <SchoolSection title={t('invitation.title')}>
        <p className="text-sm">{news}</p>
        {invite && (
          <CopyLink
            label={t('invitation.directorLink')}
            url={invite.url}
            note={t('invitation.forThemOnly', { day: dayOf(invite.expiresAt) })}
          />
        )}
      </SchoolSection>
      <SchoolAddresses slug={school.slug} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCreateAnother}>
          {t('created.another')}
        </Button>
        <Button asChild variant="accent">
          <Link href={next.href}>{next.label}</Link>
        </Button>
      </div>
    </div>
  );
}

/** Whether the e-mail left, and what to do when it did not. */
export function InvitationNews({ email, emailSent }: { email: string; emailSent: boolean }) {
  const t = useTranslations('schools.invitation');
  return <>{t.rich(emailSent ? 'sentTo' : 'notSentTo', { email, ltr })}</>;
}
