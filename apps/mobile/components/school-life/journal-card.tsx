import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import type { DailyLogEntry } from '@/lib/api/journal';
import { formatLongDay } from '@/lib/api/school-day';
import { MOOD_EMOJIS, wordsOf } from './journal-answers';
import { isWebAddress } from './web-address';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', marginTop: 6 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], width: 90 }}>
        {label}
      </Text>
      <WrittenText style={{ fontSize: 13, color: colors.ink[700], flex: 1 }}>{value}</WrittenText>
    </View>
  );
}

/** The day of one child, as their parents read it too. */
export function JournalCard({ entry, actions }: { entry: DailyLogEntry; actions?: ReactNode }) {
  const { t } = useTranslation();
  const { mood, meals, nap, bathroom, activitiesNote, generalNote } = entry;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.line,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], flex: 1 }}>
          {entry.studentName}
        </Text>
        {mood ? (
          <Text style={{ fontSize: 18 }} aria-hidden>
            {MOOD_EMOJIS[mood]}
          </Text>
        ) : null}
      </View>

      {entry.photoUrl && isWebAddress(entry.photoUrl) ? (
        <Image
          source={{ uri: entry.photoUrl }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('journal.photoOf', {
            name: entry.studentName,
            day: formatLongDay(entry.date),
          })}
          style={{
            width: '100%',
            aspectRatio: 4 / 3,
            borderRadius: radius.md,
            marginTop: 10,
            backgroundColor: colors.paper[100],
          }}
          resizeMode="cover"
        />
      ) : null}

      {mood ? <Row label={t('journal.fields.mood')} value={t(`journal.moods.${mood}`)} /> : null}
      {meals ? <Row label={t('journal.fields.meals')} value={wordsOf('meals', meals)} /> : null}
      {nap ? <Row label={t('journal.fields.nap')} value={wordsOf('nap', nap)} /> : null}
      {bathroom ? <Row label={t('journal.fields.bathroom')} value={bathroom} /> : null}
      {activitiesNote ? (
        <Row label={t('journal.fields.activities')} value={activitiesNote} />
      ) : null}
      {generalNote ? <Row label={t('journal.fields.note')} value={generalNote} /> : null}
      {actions}
    </View>
  );
}
