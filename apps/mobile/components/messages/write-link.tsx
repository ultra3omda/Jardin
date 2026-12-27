import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { ICON_SIZE, Icon, Tap, Text, useTheme } from '@klasso/ui-mobile';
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
  const theme = useTheme();
  const { open, opening, error } = useOpenConversation();
  const isOpening = opening !== null;

  function write() {
    open(to, ({ id }) =>
      router.push({ pathname: '/(app)/messages/[id]', params: { id, name } }, { withAnchor: true }),
    );
  }

  return (
    <>
      <Tap
        accessibilityLabel={t('conversations.writeTo', { name })}
        aria-busy={isOpening}
        disabled={isOpening}
        onPress={write}
        tint="none"
        style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        {/* The wheel takes the place of the icon, in a button that is waiting: never in a page. */}
        <View style={{ width: ICON_SIZE.text, alignItems: 'center' }}>
          {isOpening ? (
            <ActivityIndicator size="small" color={theme.primaryText} />
          ) : (
            <Icon name="message" tone="action" />
          )}
        </View>
        <Text variant="hintStrong" tone="action" style={{ textDecorationLine: 'underline' }}>
          {t('conversations.write')}
        </Text>
      </Tap>
      <Refusal error={error} />
    </>
  );
}
