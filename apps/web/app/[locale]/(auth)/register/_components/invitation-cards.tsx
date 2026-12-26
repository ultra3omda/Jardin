import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { SUPPORT_EMAIL } from '@/lib/config/contact';

import { AuthCard } from '../../_components/auth-card';
import { Refusal } from '../../_components/refusal';
import { useAuthPath } from '../../_components/school-of-address';

/** Nobody opens a school alone: without the link of an invitation, there is nothing to fill in. */
export function NoInviteCard() {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <AuthCard title={t('invited.only')} description={t('invited.onlyText')}>
      <p className="text-sm text-muted-foreground">{t('invited.openLink')}</p>
      <Button asChild className="w-full">
        <Link href="/#demo-form">{t('invited.askDemo')}</Link>
      </Button>
      <SupportAddress />
      <BackLink href={authPath('login')} label={t('back')} />
    </AuthCard>
  );
}

/** The link leads nowhere: said before anything is typed. */
export function UnusableInviteCard({ reason }: { reason: string }) {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <AuthCard title={t('invited.unusable')} illustration="lien-expire" isResult>
      <Refusal>{reason}</Refusal>
      <SupportAddress />
      <Button asChild className="w-full">
        <Link href={authPath('login')}>{t('signIn')}</Link>
      </Button>
    </AuthCard>
  );
}

/** Nobody knows what the link is worth yet: it may work in a moment. */
export function UncheckedInviteCard({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');

  return (
    <AuthCard title={t('invited.unchecked')} isResult>
      <Refusal>{reason}</Refusal>
      <Button className="w-full" onClick={onRetry}>
        {tCommon('retry')}
      </Button>
    </AuthCard>
  );
}

function SupportAddress() {
  const t = useTranslations('auth');
  const subject = encodeURIComponent(t('invited.mailSubject'));

  return (
    <div className="rounded-md border bg-muted/40 p-4">
      <p className="text-sm font-medium">{t('invited.question')}</p>
      <a
        href={`mailto:${SUPPORT_EMAIL}?subject=${subject}`}
        className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        {SUPPORT_EMAIL}
      </a>
    </div>
  );
}
