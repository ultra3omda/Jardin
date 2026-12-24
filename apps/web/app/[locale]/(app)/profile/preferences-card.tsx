'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Mail, Smartphone, type LucideIcon } from 'lucide-react';

import { NotSaved } from '@/components/crud/not-saved';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorRetry } from '@/components/ui/error-retry';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences,
} from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { cn } from '@/lib/utils';

const PREFERENCES = ['profile', 'preferences'] as const;

type Channel = 'pushEnabled' | 'emailNotificationsEnabled';

/** How somebody hears of what is new, besides the bell. */
export function PreferencesCard({ accessToken }: { accessToken: string }) {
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

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Notifications</CardTitle>
        <CardDescription>
          Choisissez comment être averti des nouveautés : messages, notes, absences, factures,
          annonces. Elles s’affichent toujours dans Klasso.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <NotSaved what="Votre choix n’est pas enregistré." error={change.error} />
        {error && !data && (
          <ErrorRetry message={errorMessage(error)} onRetry={() => void refetch()} />
        )}
        {!error && !data && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Chargement des préférences…
          </p>
        )}
        {shown && (
          <ul className="divide-y divide-border">
            <ChannelRow
              icon={Smartphone}
              title="Notifications push (mobile)"
              detail={
                shown.pushRegistered
                  ? 'Reçues sur votre application mobile Klasso.'
                  : 'Activez-les, puis ouvrez l’application mobile pour enregistrer votre appareil.'
              }
              label="Activer les notifications push mobile"
              checked={shown.pushEnabled}
              disabled={change.isPending}
              onChange={(pushEnabled) => change.mutate({ pushEnabled })}
            />
            <ChannelRow
              icon={Mail}
              title="Notifications par e-mail"
              detail="Envoyées à l’adresse de votre compte."
              label="Activer les notifications par e-mail"
              checked={shown.emailNotificationsEnabled}
              disabled={change.isPending}
              onChange={(emailNotificationsEnabled) => change.mutate({ emailNotificationsEnabled })}
            />
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface ChannelRowProps extends SwitchProps {
  icon: LucideIcon;
  title: string;
  detail: string;
}

function ChannelRow({ icon: Icon, title, detail, ...control }: ChannelRowProps) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
      </div>
      <Switch {...control} />
    </li>
  );
}

interface SwitchProps {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}

function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-input',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow ring-0 transition-transform',
          checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  );
}
