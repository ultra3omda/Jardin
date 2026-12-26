import { MOTION_MS, RADIUS_PX, isoDateIn } from '@ecole-saas/shared';
import type { TFunction } from 'i18next';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Platform, View } from 'react-native';

import { Text, semantic, useReducedMotion, useTheme } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import type { Message } from '@/lib/api/messaging';
import { clockTimeIn, dayAfter, formatDay, useSchoolTimeZone } from '@/lib/api/school-day';

function dayLabel(day: string, today: string, t: TFunction): string {
  if (day === today) return t('common.today');
  if (day === dayAfter(today, -1)) return t('common.yesterday');
  return formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Whether a message came after the thread was first shown, at its end. */
function useArrivals(messages: Message[]): (message: Message, index: number) => boolean {
  const [shownFirst] = useState(() => new Set(messages.map(({ id }) => id)));
  // Older messages are added above the first one known: only what follows it can be new.
  const firstKnown = messages.findIndex(({ id }) => shownFirst.has(id));
  return ({ id }, index) => !shownFirst.has(id) && index > firstKnown;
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
  const hasJustCome = useArrivals(messages);
  const last = messages.at(-1);
  return (
    <View role="log" aria-label={t('conversations.title')}>
      {messages.map((message, index) => {
        const day = days[index]!;
        return (
          <Fragment key={message.id}>
            {day === days[index - 1] ? null : <DaySeparator label={dayLabel(day, today, t)} />}
            <Arriving isNew={hasJustCome(message, index)}>
              <MessageBubble
                message={message}
                time={clockTimeIn(timeZone, new Date(message.createdAt))}
                author={message.senderId === meId ? null : otherName}
              />
            </Arriving>
          </Fragment>
        );
      })}
      {last && last.senderId === meId ? <Receipt isSeen={Boolean(last.readAt)} /> : null}
    </View>
  );
}

function DaySeparator({ label }: { label: string }) {
  return (
    <Text variant="hint" tone="muted" style={{ alignSelf: 'center', marginVertical: 12 }}>
      {label}
    </Text>
  );
}

/** A message that has just come fades in; nothing moves for somebody who asked for less movement. */
function Arriving({ isNew, children }: { isNew: boolean; children: ReactNode }) {
  const isStill = useReducedMotion();
  const fadesIn = useRef(isNew && !isStill).current;
  const presence = useRef(new Animated.Value(fadesIn ? 0 : 1)).current;
  useEffect(() => {
    if (!fadesIn) return;
    Animated.timing(presence, {
      toValue: 1,
      duration: MOTION_MS.reveal,
      // A browser has no native driver, and says so at each animation.
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [fadesIn, presence]);
  return <Animated.View style={{ opacity: presence }}>{children}</Animated.View>;
}

/** Under the last message sent: whether the other person has opened it. */
function Receipt({ isSeen }: { isSeen: boolean }) {
  const { t } = useTranslation();
  return (
    <Text
      variant="hint"
      tone="muted"
      accessibilityLiveRegion="polite"
      style={{ alignSelf: 'flex-end', marginBottom: 8 }}
    >
      {isSeen ? t('conversations.seen') : t('conversations.sent')}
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
  // Rounder on the side of the page it leans on: the end for mine, the start for the others.
  const leaning = isMine
    ? { borderTopEndRadius: RADIUS_PX.floating, borderBottomEndRadius: RADIUS_PX.floating }
    : { borderTopStartRadius: RADIUS_PX.floating, borderBottomStartRadius: RADIUS_PX.floating };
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
        backgroundColor: isMine ? theme.primaryTint : semantic.card,
        borderWidth: 1,
        borderColor: isMine ? theme.primaryTint : semantic.hairline,
        borderRadius: RADIUS_PX.container,
        ...leaning,
        paddingVertical: 10,
        paddingHorizontal: 14,
        marginBottom: 8,
      }}
    >
      <WrittenText variant="body">{message.body}</WrittenText>
      <Text variant="hint" tone="muted" style={{ marginTop: 2, alignSelf: 'flex-end' }}>
        {time}
      </Text>
    </View>
  );
}
