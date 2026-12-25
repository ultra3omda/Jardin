'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, LogOut, Monitor } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorRetry } from '@/components/ui/error-retry';
import { listSessions, revokeSession, type SessionListItem } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { deviceName } from '@/lib/ui/device-name';

const DEVICES = ['profile', 'devices'] as const;

/** Where the account is open, so that its owner can close what they do not recognize. */
export function DevicesCard({ accessToken }: { accessToken: string }) {
  const t = useTranslations('profile.devices');
  const errorMessage = useErrorMessage();
  const client = useQueryClient();
  const { data, error, refetch } = useQuery({
    queryKey: DEVICES,
    queryFn: () => listSessions(accessToken),
  });
  const signOut = useMutation({
    mutationFn: (id: string) => revokeSession(accessToken, id),
    onSettled: () => client.invalidateQueries({ queryKey: DEVICES }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('title')}</CardTitle>
        <CardDescription>{t('intro')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {signOut.error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription>{errorMessage(signOut.error)}</AlertDescription>
          </Alert>
        )}
        {error && !data && (
          <ErrorRetry message={errorMessage(error)} onRetry={() => void refetch()} />
        )}
        {!error && !data && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {t('loading')}
          </p>
        )}
        {data && (
          <ul aria-label={t('title')} className="divide-y divide-border">
            {data.map((device) => (
              <Device
                key={device.id}
                device={device}
                isLeaving={signOut.isPending && signOut.variables === device.id}
                onSignOut={() => signOut.mutate(device.id)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface DeviceProps {
  device: SessionListItem;
  isLeaving: boolean;
  onSignOut: () => void;
}

function Device({ device, isLeaving, onSignOut }: DeviceProps) {
  const t = useTranslations('profile');
  const { ip, createdAt } = device;
  const name = deviceName(device.userAgent, t);
  // A session is renewed every quarter of an hour of use: its date is the one of the last use.
  const moment = useFormats().moment(createdAt);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="flex min-w-0 items-start gap-3">
        <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5 text-sm">
          <p className="font-medium">{name}</p>
          <p className="break-words text-xs text-muted-foreground">
            {ip
              ? t.rich('devices.lastUseFrom', {
                  moment,
                  ip,
                  address: (text) => <bdi dir="ltr">{text}</bdi>,
                })
              : t('devices.lastUse', { moment })}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onSignOut}
        disabled={isLeaving}
        aria-label={t('devices.signOutOf', { device: name })}
      >
        {isLeaving ? (
          <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="me-2 h-4 w-4" aria-hidden="true" />
        )}
        {t('devices.signOut')}
      </Button>
    </li>
  );
}
