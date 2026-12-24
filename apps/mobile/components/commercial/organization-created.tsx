import { DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Button, colors, fonts, radius } from '@klasso/ui-mobile';
import type { CreateOrganizationInput, CreateOrganizationResponse } from '@/lib/api/commercial';
import { formatDay } from '@/lib/api/school-day';

interface OrganizationCreatedProps {
  created: CreateOrganizationResponse;
  /** What was asked: whom the link is for, and whether an email had to leave. */
  sent: CreateOrganizationInput;
}

/** Takes the place of the form: what is left to do for the school to open. */
export function OrganizationCreated({ created, sent }: OrganizationCreatedProps) {
  const { t } = useTranslation();
  const { organization, invite, inviteEmailSent } = created;
  const news = inviteEmailSent ? 'sentTo' : sent.sendInviteEmail ? 'notSentTo' : 'passOn';
  const text = {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fonts.body,
    color: colors.ink[700],
  };
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 24, gap: 12 }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 20, fontFamily: fonts.displayBold, color: colors.ink[900] }}
      >
        {t('sales.created.title')}
      </Text>
      <Text style={text}>{t('sales.created.text', { name: organization.name })}</Text>
      <Text style={text}>{t(`sales.created.${news}`, { email: sent.adminEmail })}</Text>
      <InvitationLink url={invite.url} expiresAt={invite.expiresAt} />
      <View style={{ marginTop: 8 }}>
        <Button label={t('sales.created.done')} onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}

function InvitationLink({ url, expiresAt }: { url: string; expiresAt: string }) {
  const { t } = useTranslation();
  // The clock that every new school is given.
  const day = formatDay(isoDateIn(DEFAULT_TIME_ZONE, new Date(expiresAt)));
  const note = { fontSize: 13, fontFamily: fonts.body, color: colors.ink[500] };
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.md,
        padding: 12,
        gap: 6,
      }}
    >
      <Text style={{ fontSize: 13, fontFamily: fonts.bodySemibold, color: colors.ink[700] }}>
        {t('sales.created.link')}
      </Text>
      <Text
        selectable
        style={{
          fontSize: 14,
          fontFamily: fonts.body,
          color: colors.ink[900],
          writingDirection: 'ltr',
        }}
      >
        {url}
      </Text>
      <Text style={note}>{t('sales.created.forThemOnly', { day })}</Text>
    </View>
  );
}
