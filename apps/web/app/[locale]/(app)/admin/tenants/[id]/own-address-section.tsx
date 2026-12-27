'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { SchoolSection } from '@/components/admin/school-section';
import { DomainStatusBadge } from '@/components/tenants/domain-status-badge';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { retryTenantDomain, type TenantSummary } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The address that belongs to the school alone, when the platform is able to create one. */
export function OwnAddressSection({ school }: { school: TenantSummary }) {
  const t = useTranslations('platform.address');
  const tCommon = useTranslations('common');
  const { customDomain, domainStatus, isDomainAutomated } = school;
  return (
    <SchoolSection title={t('title')}>
      {domainStatus !== 'NONE' && (
        <div className="flex flex-wrap items-center gap-3">
          <DomainStatusBadge status={domainStatus} />
          {customDomain && (
            <a
              href={`https://${customDomain}`}
              target="_blank"
              rel="noreferrer"
              dir="ltr"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
            >
              {customDomain}
              <span className="sr-only"> {tCommon('newTab')}</span>
            </a>
          )}
        </div>
      )}
      {isDomainAutomated ? (
        <CreateAddress school={school} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('off')}</p>
      )}
    </SchoolSection>
  );
}

function CreateAddress({ school }: { school: TenantSummary }) {
  const t = useTranslations('platform.address');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const creation = useMutation({
    mutationFn: () => retryTenantDomain(requireToken(accessToken), school.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });

  if (school.domainStatus === 'ACTIVE') return null;
  if (school.domainStatus === 'PROVISIONING') {
    return <p className="text-sm text-muted-foreground">{t('inProgress')}</p>;
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        onClick={() => creation.mutate()}
        loading={creation.isPending}
      >
        {t(school.domainStatus === 'FAILED' ? 'createAgain' : 'create')}
      </Button>
      {creation.error && <Notice role="negative">{errorMessage(creation.error)}</Notice>}
    </>
  );
}
