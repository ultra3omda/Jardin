import { Ionicons } from '@expo/vector-icons';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { openConversation } from '@/lib/api/messaging';

interface WriteLinkProps {
  /** The account to write to. */
  to: string;
  name: string;
}

/** Leads from somebody's name to the conversation with them, opened when there was none. */
export function WriteLink({ to, name }: WriteLinkProps) {
  const { t } = useTranslation();
  const open = useMutation({
    mutationFn: () => openConversation(to),
    onSuccess: ({ id }) =>
      router.push({ pathname: '/(app)/messages/[id]', params: { id, name } }, { withAnchor: true }),
  });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('conversations.writeTo', { name })}
        aria-busy={open.isPending}
        disabled={open.isPending}
        onPress={() => open.mutate()}
        hitSlop={8}
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 32,
        }}
      >
        <Ionicons name="chatbubble-outline" size={14} color={colors.teal[700]} />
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
      <Refusal error={open.error} />
    </>
  );
}
