'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, Monitor } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Notice } from '@/components/ui/notice';
import { listSessions, revokeSession, type SessionListItem } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { deviceName } from '@/lib/ui/device-name';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';

import { ProfilePart } from './profile-section';
import { WaitingLines } from './waiting-lines';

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
  const isWaiting = !error && !data;
  const isSkeletonShown = useDelayedFlag(isWaiting);

  return (
    <ProfilePart title={t('title')} intro={t('intro')}>
      {signOut.error && <Notice role="negative">{errorMessage(signOut.error)}</Notice>}
      {error && !data && (
        <ErrorRetry message={errorMessage(error)} onRetry={() => void refetch()} />
      )}
      {(isWaiting || isSkeletonShown) && (
        <WaitingLines label={t('loading')} isShown={isSkeletonShown} />
      )}
      {data && !isSkeletonShown && (
        <ul aria-label={t('title')} className="divide-y divide-hairline">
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
    </ProfilePart>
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
        <Monitor className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p className="font-medium text-foreground">{name}</p>
          <p className="break-words text-sm text-muted-foreground">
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
        onClick={onSignOut}
        loading={isLeaving}
        aria-label={t('devices.signOutOf', { device: name })}
      >
        <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        {t('devices.signOut')}
      </Button>
    </li>
  );
}
