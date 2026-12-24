import type { TFunction } from 'i18next';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { isoDateIn } from '@ecole-saas/shared';
import { colors, useTheme } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import type { Message } from '@/lib/api/messaging';
import { clockTimeIn, dayAfter, formatDay, useSchoolTimeZone } from '@/lib/api/school-day';

function dayLabel(day: string, today: string, t: TFunction): string {
  if (day === today) return t('common.today');
  if (day === dayAfter(today, -1)) return t('common.yesterday');
  return formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The messages in reading order, with the day above the first message of each day. */
export function MessageThread({
  messages,
  meId,
  otherName,
}: {
  messages: Message[];
  meId: string | undefined;
  otherName: string;
}) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const today = isoDateIn(timeZone);
  const days = messages.map(({ createdAt }) => isoDateIn(timeZone, new Date(createdAt)));
  return (
    <View role="log" aria-label={t('conversations.title')}>
      {messages.map((message, index) => {
        const day = days[index]!;
        return (
          <Fragment key={message.id}>
            {day === days[index - 1] ? null : <DaySeparator label={dayLabel(day, today, t)} />}
            <MessageBubble
              message={message}
              time={clockTimeIn(timeZone, new Date(message.createdAt))}
              author={message.senderId === meId ? null : otherName}
            />
          </Fragment>
        );
      })}
    </View>
  );
}

function DaySeparator({ label }: { label: string }) {
  return (
    <Text style={{ alignSelf: 'center', color: colors.ink[500], fontSize: 12, marginVertical: 12 }}>
      {label}
    </Text>
  );
}

/** `author` is null for the messages of the person holding the phone. */
function MessageBubble({
  message,
  time,
  author,
}: {
  message: Message;
  time: string;
  author: string | null;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMine = author === null;
  return (
    <View
      accessible
      role="group"
      // Colour and side tell who speaks; a screen reader needs the name.
      accessibilityLabel={t('conversations.says', {
        name: author ?? t('conversations.you'),
        time,
        text: message.body,
      })}
      style={{
        alignSelf: isMine ? 'flex-end' : 'flex-start',
        maxWidth: '82%',
        backgroundColor: isMine ? theme.primary : colors.white,
        borderWidth: isMine ? 0 : 1,
        borderColor: colors.line,
        borderRadius: 16,
        borderBottomEndRadius: isMine ? 4 : 16,
        borderBottomStartRadius: isMine ? 16 : 4,
        paddingVertical: 9,
        paddingHorizontal: 13,
        marginBottom: 8,
      }}
    >
      <WrittenText style={{ fontSize: 14, color: isMine ? theme.onPrimary : colors.ink[900] }}>
        {message.body}
      </WrittenText>
      <Text
        style={{
          fontSize: 11,
          color: isMine ? theme.onPrimary : colors.ink[500],
          marginTop: 4,
          alignSelf: 'flex-end',
        }}
      >
        {time}
      </Text>
    </View>
  );
}
