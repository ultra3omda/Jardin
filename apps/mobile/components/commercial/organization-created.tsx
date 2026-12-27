import { DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import {
  Button,
  Card,
  Notice,
  ScreenHeader,
  Text,
  haptic,
  semantic,
  type NoticeRole,
} from '@klasso/ui-mobile';
import type { CreateOrganizationInput, CreateOrganizationResponse } from '@/lib/api/commercial';
import { formatDay } from '@/lib/api/school-day';

interface OrganizationCreatedProps {
  created: CreateOrganizationResponse;
  /** What was asked: whom the link is for, and whether an email had to leave. */
  sent: CreateOrganizationInput;
}

/** The invitation left; it did not, and the agent has to see to it; none was asked for. */
const NEWS_MEANING = {
  sentTo: 'positive',
  notSentTo: 'caution',
  passOn: 'info',
} as const satisfies Record<string, NoticeRole>;

/** Takes the place of the form: what is left to do for the school to open. */
export function OrganizationCreated({ created, sent }: OrganizationCreatedProps) {
  const { t } = useTranslation();
  const { organization, invite, inviteEmailSent } = created;
  const news = inviteEmailSent ? 'sentTo' : sent.sendInviteEmail ? 'notSentTo' : 'passOn';
  // Shown once the school is recorded: the hand is told that it went through.
  useEffect(() => haptic('success'), []);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <ScreenHeader title={t('sales.created.title')} />
      <View style={{ gap: 16 }}>
        <Text>{t('sales.created.text', { name: organization.name })}</Text>
        <Notice role={NEWS_MEANING[news]}>
          {t(`sales.created.${news}`, { email: sent.adminEmail })}
        </Notice>
        <InvitationLink url={invite.url} expiresAt={invite.expiresAt} />
        <Button label={t('sales.created.done')} onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}

function InvitationLink({ url, expiresAt }: { url: string; expiresAt: string }) {
  const { t } = useTranslation();
  // The clock that every new school is given.
  const day = formatDay(isoDateIn(DEFAULT_TIME_ZONE, new Date(expiresAt)));
  return (
    <Card style={{ gap: 8 }}>
      <Text variant="hintStrong">{t('sales.created.link')}</Text>
      <Text selectable style={{ writingDirection: 'ltr' }}>
        {url}
      </Text>
      <Text variant="hint" tone="muted">
        {t('sales.created.forThemOnly', { day })}
      </Text>
    </Card>
  );
}
