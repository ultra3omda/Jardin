import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { useOpenConversation } from '@/lib/messaging/use-open-conversation';

interface WriteLinkProps {
  /** The account to write to. */
  to: string;
  name: string;
}

/** Leads from somebody's name to the conversation with them, opened when there was none. */
export function WriteLink({ to, name }: WriteLinkProps) {
  const { t } = useTranslation();
  const { open, opening, error } = useOpenConversation();
  const isOpening = opening !== null;

  function write() {
    open(to, ({ id }) =>
      router.push({ pathname: '/(app)/messages/[id]', params: { id, name } }, { withAnchor: true }),
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('conversations.writeTo', { name })}
        aria-busy={isOpening}
        disabled={isOpening}
        onPress={write}
        hitSlop={8}
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 32,
        }}
      >
        {isOpening ? (
          <ActivityIndicator size={14} color={colors.teal[700]} />
        ) : (
          <Ionicons name="chatbubble-outline" size={14} color={colors.teal[700]} />
        )}
        <Text
          style={{
            fontSize: 13,
            fontWeight: '600',
            color: colors.teal[700],
            textDecorationLine: 'underline',
          }}
        >
          {t('conversations.write')}
        </Text>
      </Pressable>
      <Refusal error={error} />
    </>
  );
}
