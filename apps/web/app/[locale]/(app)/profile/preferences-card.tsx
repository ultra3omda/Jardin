'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Smartphone, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { ErrorRetry } from '@/components/ui/error-retry';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences,
} from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import { cn } from '@/lib/utils';

import { ProfileSection } from './profile-section';
import { WaitingLines } from './waiting-lines';

const PREFERENCES = ['profile', 'preferences'] as const;

type Channel = 'pushEnabled' | 'emailNotificationsEnabled';

/** How somebody hears of what is new, besides the bell. */
export function PreferencesCard({ accessToken }: { accessToken: string }) {
  const t = useSchoolTexts('profile.notifications');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const client = useQueryClient();
  const { data, error, refetch } = useQuery({
    queryKey: PREFERENCES,
    queryFn: () => getNotificationPreferences(accessToken),
  });
  const change = useMutation({
    mutationFn: (choice: Partial<Record<Channel, boolean>>) =>
      updateNotificationPreferences(accessToken, choice),
    onSuccess: (saved) => client.setQueryData<NotificationPreferences>(PREFERENCES, saved),
  });
  // While it is being saved, the switch shows what was asked; after a failure, what is stored.
  const shown = data && { ...data, ...(change.isPending && change.variables) };
  const isWaiting = !error && !data;
  const isSkeletonShown = useDelayedFlag(isWaiting);

  return (
    <ProfileSection title={t('title')} intro={t('intro')}>
      <NotSaved what={t('notSaved')} error={change.error} />
      {error && !data && (
        <ErrorRetry message={errorMessage(error)} onRetry={() => void refetch()} />
      )}
      {(isWaiting || isSkeletonShown) && (
        <WaitingLines label={tCommon('loadingData')} isShown={isSkeletonShown} />
      )}
      {shown && !isSkeletonShown && (
        <ul className="divide-y divide-hairline">
          <ChannelRow
            icon={Smartphone}
            name={t('phone')}
            detail={t(shown.pushRegistered ? 'phoneReady' : 'phoneMissing')}
            checked={shown.pushEnabled}
            disabled={change.isPending}
            onChange={(pushEnabled) => change.mutate({ pushEnabled })}
          />
          <ChannelRow
            icon={Mail}
            name={t('email')}
            detail={t('emailTo')}
            checked={shown.emailNotificationsEnabled}
            disabled={change.isPending}
            onChange={(emailNotificationsEnabled) => change.mutate({ emailNotificationsEnabled })}
          />
        </ul>
      )}
    </ProfileSection>
  );
}

interface ChannelRowProps extends Omit<SwitchProps, 'described' | 'named'> {
  icon: LucideIcon;
  name: string;
  detail: string;
}

function ChannelRow({ icon: Icon, name, detail, ...control }: ChannelRowProps) {
  const id = useId();
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div className="flex min-w-0 items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p id={`${id}-name`} className="font-medium text-foreground">
            {name}
          </p>
          <p id={`${id}-detail`} className="text-sm text-muted-foreground">
            {detail}
          </p>
        </div>
      </div>
      <Switch {...control} named={`${id}-name`} described={`${id}-detail`} />
    </li>
  );
}

interface SwitchProps {
  /** The elements that name it and describe it. */
  named: string;
  described: string;
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}

/**
 * On or off, told by where the knob stands as well as by the colour. The button is as tall as a
 * finger needs; the track inside it is smaller. It keeps its colours while its choice is being
 * saved: it only stops answering.
 */
function Switch({ named, described, checked, disabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={named}
      aria-describedby={described}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group flex h-11 shrink-0 cursor-pointer items-center rounded-full px-0.5 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-progress"
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex h-6 w-11 items-center rounded-full px-0.5 duration-press ease-standard motion-safe:transition-colors',
          checked ? 'bg-primary' : 'bg-control group-hover:bg-control-strong',
        )}
      >
        <span
          className={cn(
            'h-5 w-5 rounded-full bg-card shadow-raised duration-press ease-standard motion-safe:transition-transform',
            checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0',
          )}
        />
      </span>
    </button>
  );
}
