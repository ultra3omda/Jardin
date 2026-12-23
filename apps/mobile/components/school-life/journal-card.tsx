import type { ReactNode } from 'react';
import { Image, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { DailyLogEntry } from '@/lib/api/journal';
import { formatLongDay } from '@/lib/api/school-day';
import { MOODS } from './journal-answers';

/** Until the storage has a public address, a photo is stored under a name that cannot be opened. */
const WEB_ADDRESS = /^https?:\/\//;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', marginTop: 6 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], width: 90 }}>
        {label}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], flex: 1 }}>{value}</Text>
    </View>
  );
}

/** The day of one child, as their parents read it too. */
export function JournalCard({ entry, actions }: { entry: DailyLogEntry; actions?: ReactNode }) {
  const mood = entry.mood ? MOODS[entry.mood] : null;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.paper[100],
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], flex: 1 }}>
          {entry.studentName}
        </Text>
        {mood ? (
          <Text style={{ fontSize: 18 }} aria-hidden>
            {mood.emoji}
          </Text>
        ) : null}
      </View>

      {entry.photoUrl && WEB_ADDRESS.test(entry.photoUrl) ? (
        <Image
          source={{ uri: entry.photoUrl }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Photo de ${entry.studentName}, ${formatLongDay(entry.date)}`}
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

      {mood ? <Row label="Humeur" value={mood.label} /> : null}
      {entry.meals ? <Row label="Repas" value={entry.meals} /> : null}
      {entry.nap ? <Row label="Sieste" value={entry.nap} /> : null}
      {entry.bathroom ? <Row label="Propreté" value={entry.bathroom} /> : null}
      {entry.activitiesNote ? <Row label="Activités" value={entry.activitiesNote} /> : null}
      {entry.generalNote ? <Row label="Mot du jour" value={entry.generalNote} /> : null}
      {actions}
    </View>
  );
}
