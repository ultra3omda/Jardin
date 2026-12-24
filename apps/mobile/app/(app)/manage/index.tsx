import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { colors, radius, tintOf } from '@klasso/ui-mobile';
import { Chevron } from '@/components/ui/chevron';
import { SectionTitle } from '@/components/ui/section-title';
import { MANAGE_ENTRIES, MANAGE_GROUPS, hrefOf, type ManagePage } from '@/lib/manage-hub';

/** What a school runs from the phone, by domain. */
export default function ManageHubScreen() {
  const { t } = useTranslation();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 16 }}>
        {t('manage.intro')}
      </Text>
      {MANAGE_GROUPS.map(({ domain, pages }) => (
        <View key={domain} style={{ marginBottom: 18 }}>
          <SectionTitle>{t(`manage.domains.${domain}`)}</SectionTitle>
          {pages.map((page) => (
            <PageRow key={page} page={page} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function PageRow({ page }: { page: ManagePage }) {
  const { t } = useTranslation();
  const { icon, color } = MANAGE_ENTRIES[page];
  const title = t(`manage.entries.${page}.title`);
  const text = t(`manage.entries.${page}.text`);
  return (
    <Pressable
      onPress={() => router.push(hrefOf(page))}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={text}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 16,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          backgroundColor: tintOf(color),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{text}</Text>
      </View>
      <Chevron towards="next" />
    </Pressable>
  );
}
