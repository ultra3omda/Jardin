import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import {
  ICON_SIZE,
  Icon,
  Notice,
  Tap,
  semantic,
  textVariants,
  useFace,
  useTheme,
} from '@klasso/ui-mobile';
import { useSendMessage } from '@/lib/api/messaging';
import { useDraft } from '@/lib/messaging/use-draft';

/** Five lines or so: beyond, the field scrolls and the thread keeps its room. */
const TALLEST_FIELD = 132;
/** In every language: it is also the line IBM Plex Sans Arabic has by itself at this size. */
const { lineHeight } = textVariants.body;

/** Writes in a conversation. The text is only erased once the API has it. */
export function Composer({
  conversationId,
  onSend,
}: {
  conversationId: string;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  const { fontFamily, fontSize } = useFace('body');
  const draft = useDraft(conversationId);
  const { send, isSending, error } = useSendMessage(conversationId, draft.forget);
  const body = draft.text.trim();

  function submit() {
    onSend();
    send(body);
  }

  return (
    <View
      style={{
        gap: 8,
        padding: 12,
        paddingBottom: Platform.OS === 'ios' ? 24 : 12,
        backgroundColor: semantic.card,
        borderTopWidth: 1,
        borderTopColor: semantic.hairline,
      }}
    >
      {error ? (
        <Notice role="negative" accessibilityRole="alert">
          {t('conversations.notSent', { reason: error.message })}
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <TextInput
          value={draft.text}
          onChangeText={draft.write}
          placeholder={t('conversations.yourMessage')}
          placeholderTextColor={semantic.textMuted}
          multiline
          accessibilityLabel={t('conversations.yourMessage')}
          style={{
            flex: 1,
            minHeight: TOUCH_TARGET_PX.mobile,
            maxHeight: TALLEST_FIELD,
            borderWidth: 1,
            borderColor: semantic.control,
            borderRadius: RADIUS_PX.control,
            paddingHorizontal: 12,
            paddingVertical: 11,
            fontFamily,
            fontSize,
            lineHeight,
            color: semantic.text,
            backgroundColor: semantic.card,
          }}
        />
        <SendButton isSending={isSending} isEmpty={!body} onPress={submit} />
      </View>
    </View>
  );
}

interface SendButtonProps {
  isSending: boolean;
  /** Nothing is written yet: there is nothing to send. */
  isEmpty: boolean;
  onPress: () => void;
}

/** The one filled button of a conversation. Without a text it says so by its colour. */
function SendButton({ isSending, isEmpty, onPress }: SendButtonProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isFilled = isSending || !isEmpty;
  return (
    <Tap
      onPress={onPress}
      disabled={isSending || isEmpty}
      feedback="selection"
      tint="none"
      accessibilityLabel={t('conversations.send')}
      // `aria-busy` rather than `accessibilityState`, which the web build ignores.
      aria-busy={isSending}
      style={({ pressed }) => ({
        borderRadius: RADIUS_PX.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: !isFilled ? semantic.sunken : pressed ? theme.primaryDark : theme.primary,
      })}
    >
      {isSending ? (
        <ActivityIndicator size="small" color={theme.onPrimary} />
      ) : (
        <Icon
          name="send"
          size={ICON_SIZE.button}
          color={isFilled ? theme.onPrimary : semantic.textDisabled}
        />
      )}
    </Tap>
  );
}
