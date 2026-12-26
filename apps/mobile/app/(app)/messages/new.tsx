import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View, type ViewStyle } from 'react-native';

import { RADIUS_PX } from '@ecole-saas/shared';
import { Notice, Tap, Text, semantic, useTheme } from '@klasso/ui-mobile';
import { PersonMark } from '@/components/messages/person-mark';
import { SearchableList } from '@/components/ui/searchable-list';
import { describeContact, fullNameOf, useContacts, type Contact } from '@/lib/api/messaging';
import { listOf } from '@/lib/i18n/punctuation';
import { useOpenConversation } from '@/lib/messaging/use-open-conversation';

/** A row laid on the paper, as a card is: a hairline and no shadow. */
const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  minHeight: 64,
  paddingVertical: 12,
  paddingHorizontal: 16,
  marginBottom: 8,
  backgroundColor: semantic.card,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
};

/**
 * Chooses whom to write to, then opens the conversation. The school says who may
 * be: a family writes to the direction and to the teachers of its children.
 */
export default function NewConversationScreen() {
  const { t } = useTranslation();
  const contacts = useContacts();
  const { open, opening, error } = useOpenConversation();

  function writeTo(contact: Contact) {
    if (opening) return;
    open(contact.userId, ({ id }) =>
      router.replace({
        pathname: '/(app)/messages/[id]',
        params: { id, name: fullNameOf(contact) },
      }),
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      {error ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          <Notice role="negative" accessibilityRole="alert">
            {error.message}
          </Notice>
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
            isOpening={opening === contact.userId}
            onPress={() => writeTo(contact)}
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
  const theme = useTheme();
  const name = fullNameOf(contact);
  const about = describeContact(contact);
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={listOf([t('conversations.writeTo', { name }), about])}
      // `aria-busy` rather than `accessibilityState`, which the web build ignores.
      aria-busy={isOpening}
      style={ROW}
    >
      <PersonMark firstName={contact.firstName} lastName={contact.lastName} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="cardTitle">{name}</Text>
        <Text variant="hint" tone="muted">
          {about}
        </Text>
      </View>
      {/* The row is the button: its wheel turns while the conversation opens. */}
      {isOpening ? <ActivityIndicator size="small" color={theme.primaryText} /> : null}
    </Tap>
  );
}
