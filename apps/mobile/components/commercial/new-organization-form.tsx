import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Platform, Switch, View } from 'react-native';

import {
  Button,
  FormField,
  Notice,
  Picker,
  Text,
  haptic,
  semantic,
  useTheme,
} from '@klasso/ui-mobile';
import { FormScreen } from '@/components/ui/form-screen';
import { LeaveQuestion } from '@/components/ui/leave-question';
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
  Platform.OS === 'ios' ? {} : { thumbColor: semantic.card, activeThumbColor: semantic.card };

/** Registers a school that signed, and invites the person who will direct it. */
export function NewOrganizationForm({ creation }: { creation: Creation }) {
  const { t } = useTranslation();
  const form = useNewOrganization(creation);
  return (
    <FormScreen contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
        {t('sales.create.intro')}
      </Text>
      <SchoolFields form={form} />
      <DirectorFields form={form} />
      <View style={{ gap: 12, marginTop: 8 }}>
        <Text variant="hint" tone="muted">
          {t('sales.create.contractOnWebsite')}
        </Text>
        {form.refusal ? (
          <Notice role="negative" accessibilityRole="alert">
            {form.refusal}
          </Notice>
        ) : null}
        <Button label={t('sales.create.submit')} onPress={form.submit} loading={form.isSending} />
      </View>
      <LeaveQuestion isUnsaved={form.isUnsaved} isSaving={form.isSending} />
    </FormScreen>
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
  return (
    <View style={{ marginTop: 16 }}>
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
      <ByEmail isChosen={form.isEmailed} onChange={form.setIsEmailed} />
    </View>
  );
}

/** Whether Klasso writes to the director, or the agent passes the link on. */
function ByEmail({ isChosen, onChange }: { isChosen: boolean; onChange: (is: boolean) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t('sales.create.byEmail');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: TOUCH_TARGET_PX.mobile,
        paddingVertical: 8,
      }}
    >
      <Text variant="label" style={{ flex: 1 }}>
        {label}
      </Text>
      <Switch
        value={isChosen}
        onValueChange={(isOn) => {
          haptic('selection');
          onChange(isOn);
        }}
        trackColor={{ true: theme.primary, false: semantic.control }}
        {...WHITE_KNOB}
        accessibilityLabel={label}
      />
    </View>
  );
}
