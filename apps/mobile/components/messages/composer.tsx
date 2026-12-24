import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { colors, radius, useTheme } from '@klasso/ui-mobile';
import { useSendMessage } from '@/lib/api/messaging';

/** Writes in a conversation. The text is only erased once the API has it. */
export function Composer({
  conversationId,
  onSend,
}: {
  conversationId: string;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const send = useSendMessage(conversationId);
  const [text, setText] = useState('');
  const body = text.trim();
  const isDisabled = send.isPending || !body;

  function submit() {
    onSend();
    send.mutate(body, {
      // What was typed while the message was leaving is kept.
      onSuccess: () => setText((current) => (current.trim() === body ? '' : current)),
    });
  }

  return (
    <View
      style={{
        padding: 12,
        paddingBottom: Platform.OS === 'ios' ? 24 : 12,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      {send.isError ? (
        <Text
          accessibilityRole="alert"
          style={{ color: colors.danger, fontSize: 13, marginBottom: 8 }}
        >
          {t('conversations.notSent', { reason: send.error.message })}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('conversations.yourMessage')}
          placeholderTextColor={colors.ink[500]}
          multiline
          accessibilityLabel={t('conversations.yourMessage')}
          style={{
            flex: 1,
            maxHeight: 110,
            minHeight: 42,
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: radius.lg,
            paddingHorizontal: 12,
            paddingTop: 10,
            paddingBottom: 10,
            fontSize: 15,
            color: colors.ink[900],
            backgroundColor: colors.paper[50],
          }}
        />
        <Pressable
          onPress={submit}
          disabled={isDisabled}
          accessibilityRole="button"
          accessibilityLabel={t('conversations.send')}
          aria-busy={send.isPending}
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: theme.primary,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          {send.isPending ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 18 }}>↑</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
