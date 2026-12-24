'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { SchoolSection } from '@/components/admin/school-section';
import { DomainStatusBadge } from '@/components/tenants/domain-status-badge';
import { Button } from '@/components/ui/button';
import { retryTenantDomain, type TenantSummary } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The address that belongs to the school alone, when the platform is able to create one. */
export function OwnAddressSection({ school }: { school: TenantSummary }) {
  const { customDomain, domainStatus, isDomainAutomated } = school;
  return (
    <SchoolSection title="Adresse propre à l'école">
      {domainStatus !== 'NONE' && (
        <div className="flex flex-wrap items-center gap-3">
          <DomainStatusBadge status={domainStatus} />
          {customDomain && (
            <a
              href={`https://${customDomain}`}
              target="_blank"
              rel="noreferrer"
              dir="ltr"
              className="text-sm font-medium text-primary hover:underline"
            >
              {customDomain}
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          )}
        </div>
      )}
      {isDomainAutomated ? (
        <CreateAddress school={school} />
      ) : (
        <p className="text-sm text-muted-foreground">
          La création automatique des adresses n&apos;est pas activée. L&apos;école utilise la page
          de connexion ci-dessus.
        </p>
      )}
    </SchoolSection>
  );
}

function CreateAddress({ school }: { school: TenantSummary }) {
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const creation = useMutation({
    mutationFn: () => retryTenantDomain(requireToken(accessToken), school.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });

  if (school.domainStatus === 'ACTIVE') return null;
  if (school.domainStatus === 'PROVISIONING') {
    return (
      <p className="text-sm text-muted-foreground">
        L&apos;adresse est en cours de création. Cela peut prendre une demi-heure.
      </p>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => creation.mutate()}
        disabled={creation.isPending}
      >
        {school.domainStatus === 'FAILED' ? "Recréer l'adresse propre" : "Créer l'adresse propre"}
      </Button>
      {creation.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(creation.error)}
        </p>
      )}
    </>
  );
}
