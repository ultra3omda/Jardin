import { Fragment } from 'react';
import { Text, View } from 'react-native';
import { colors, useTheme } from '@klasso/ui-mobile';
import type { Message } from '@/lib/api/messaging';

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

function dayLabel(day: Date): string {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (isSameDay(day, today)) return "Aujourd'hui";
  if (isSameDay(day, yesterday)) return 'Hier';
  return day.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function timeLabel(date: Date): string {
  const [hours, minutes] = [date.getHours(), date.getMinutes()];
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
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
  return (
    <View role="log" aria-label="Messages">
      {messages.map((message, index) => {
        const sentAt = new Date(message.createdAt);
        const previous = messages[index - 1];
        const isNewDay = !previous || !isSameDay(new Date(previous.createdAt), sentAt);
        return (
          <Fragment key={message.id}>
            {isNewDay ? <DaySeparator label={dayLabel(sentAt)} /> : null}
            <MessageBubble
              message={message}
              time={timeLabel(sentAt)}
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
  const theme = useTheme();
  const isMine = author === null;
  return (
    <View
      accessible
      role="group"
      // Colour and side tell who speaks; a screen reader needs the name.
      accessibilityLabel={`${author ?? 'Vous'}, ${time} : ${message.body}`}
      style={{
        alignSelf: isMine ? 'flex-end' : 'flex-start',
        maxWidth: '82%',
        backgroundColor: isMine ? theme.primary : colors.white,
        borderWidth: isMine ? 0 : 1,
        borderColor: colors.line,
        borderRadius: 16,
        borderBottomRightRadius: isMine ? 4 : 16,
        borderBottomLeftRadius: isMine ? 16 : 4,
        paddingVertical: 9,
        paddingHorizontal: 13,
        marginBottom: 8,
      }}
    >
      <Text style={{ fontSize: 14, color: isMine ? theme.onPrimary : colors.ink[900] }}>
        {message.body}
      </Text>
      <Text
        style={{
          fontSize: 11,
          color: isMine ? theme.onPrimary : colors.ink[500],
          marginTop: 4,
          textAlign: 'right',
        }}
      >
        {time}
      </Text>
    </View>
  );
}
