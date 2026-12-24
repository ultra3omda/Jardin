import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from 'react-native';

import { Button, FormField, Picker, colors, fonts } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import type { TenantType } from '@/lib/api/commercial';
import { useNewOrganization, type Creation, type NewOrganization } from './use-new-organization';

const TYPES: TenantType[] = ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED'];

/** An address or a code: the phone must neither correct it nor give it a capital. */
const AS_TYPED = { autoCapitalize: 'none', autoCorrect: false } as const;

/**
 * The knob of a switch, white everywhere. An iPhone draws it so, with a shadow that it loses once
 * it is given a colour; Android and a browser, which has its own name for it, would draw it green.
 */
const WHITE_KNOB =
  Platform.OS === 'ios' ? {} : { thumbColor: colors.surface, activeThumbColor: colors.surface };

/** Registers a school that signed, and invites the person who will direct it. */
export function NewOrganizationForm({ creation }: { creation: Creation }) {
  const { t } = useTranslation();
  const form = useNewOrganization(creation);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text
          style={{
            fontSize: 14,
            lineHeight: 20,
            fontFamily: fonts.body,
            color: colors.ink[500],
            marginBottom: 16,
          }}
        >
          {t('sales.create.intro')}
        </Text>
        <SchoolFields form={form} />
        <DirectorFields form={form} />
        <View style={{ gap: 12, marginTop: 8 }}>
          <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.muted }}>
            {t('sales.create.contractOnWebsite')}
          </Text>
          {form.refusal ? <Notice tone="error" text={form.refusal} /> : null}
          <Button label={t('sales.create.submit')} onPress={form.submit} loading={form.isSending} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SchoolFields({ form }: { form: NewOrganization }) {
  const { t } = useTranslation();
  return (
    <>
      <FormField label={t('setup.name')} required {...form.field('name')} />
      <FormField
        label={t('sales.code')}
        required
        hint={t('sales.create.codeHint')}
        {...AS_TYPED}
        {...form.field('code')}
      />
      <Picker
        label={t('fields.type')}
        required
        value={form.type}
        onChange={(type) => form.setType(type as TenantType)}
        options={TYPES.map((type) => ({ value: type, label: t(`profile.schoolTypes.${type}`) }))}
      />
    </>
  );
}

function DirectorFields({ form }: { form: NewOrganization }) {
  const { t } = useTranslation();
  const byEmail = t('sales.create.byEmail');
  return (
    <View style={{ marginTop: 8 }}>
      <SectionTitle>{t('sales.create.director')}</SectionTitle>
      <FormField
        label={t('fields.email')}
        required
        keyboardType="email-address"
        {...AS_TYPED}
        {...form.field('email')}
      />
      <FormField label={t('fields.firstName')} required {...form.field('firstName')} />
      <FormField label={t('fields.lastName')} required {...form.field('lastName')} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
        <Text style={{ flex: 1, fontSize: 14, fontFamily: fonts.body, color: colors.ink[700] }}>
          {byEmail}
        </Text>
        <Switch
          value={form.isEmailed}
          onValueChange={form.setIsEmailed}
          trackColor={{ true: colors.ambre[500], false: colors.outline }}
          {...WHITE_KNOB}
          accessibilityLabel={byEmail}
        />
      </View>
    </View>
  );
}
