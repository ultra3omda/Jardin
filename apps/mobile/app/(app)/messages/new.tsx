import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  describeContact,
  fullNameOf,
  openConversation,
  useContacts,
  type Contact,
} from '@/lib/api/messaging';
import { listOf } from '@/lib/i18n/punctuation';

/**
 * Chooses whom to write to, then opens the conversation. The school says who may
 * be: a family writes to the direction and to the teachers of its children.
 */
export default function NewConversationScreen() {
  const { t } = useTranslation();
  const contacts = useContacts();
  const open = useMutation({
    mutationFn: ({ userId }: Contact) => openConversation(userId),
    onSuccess: ({ id }, contact) =>
      router.replace({
        pathname: '/(app)/messages/[id]',
        params: { id, name: fullNameOf(contact) },
      }),
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      {open.error ? (
        <View style={{ paddingHorizontal: 16 }}>
          <Refusal error={open.error} />
        </View>
      ) : null}
      <SearchableList
        list={contacts}
        counted={(count) => t('conversations.people', { count })}
        searchLabel={t('conversations.searchPerson')}
        empty={{
          icon: 'people-outline',
          title: t('conversations.nobodyYet'),
          description: t('conversations.nobodyYetText'),
        }}
        loadError={t('conversations.peopleNotLoaded')}
        renderItem={(contact) => (
          <ContactRow
            contact={contact}
            isOpening={open.isPending && open.variables.id === contact.id}
            onPress={() => {
              if (!open.isPending) open.mutate(contact);
            }}
          />
        )}
      />
    </View>
  );
}

function ContactRow({
  contact,
  isOpening,
  onPress,
}: {
  contact: Contact;
  isOpening: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const name = fullNameOf(contact);
  const about = describeContact(contact);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={listOf([t('conversations.writeTo', { name }), about])}
      aria-busy={isOpening}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        padding: 14,
        marginBottom: 8,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>{name}</Text>
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{about}</Text>
      </View>
      {isOpening ? <ActivityIndicator color={colors.ambre[500]} /> : null}
    </Pressable>
  );
}
