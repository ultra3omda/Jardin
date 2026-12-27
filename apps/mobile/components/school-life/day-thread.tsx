import { RADIUS_PX } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View, type ViewStyle } from 'react-native';

import { Icon, Skeleton, Tap, Text, semantic, statusColors } from '@klasso/ui-mobile';
import { Written } from '@/components/ui/written';
import type { AttendanceStatus } from '@/lib/api/attendance';
import { formatLongDay } from '@/lib/api/school-day';
import {
  GAUGE_SEGMENTS,
  stationsOf,
  type DayTold,
  type Station,
  type StationName,
} from './day-stations';

interface DayThreadProps {
  /** What the journal holds for this child and this day: read as it is, nothing is computed. */
  entry: DayTold;
  /** How the child was marked at the register, when it is known. */
  presence?: AttendanceStatus | null;
  /** Where the educator writes: each station then opens its choice. A parent only reads. */
  onStation?: (station: StationName) => void;
}

/** The round mark of a station, and the line that leads to the next one. */
const NODE = 32;
const NODE_ICON = 18;
const LINE_WIDTH = 2;
const BETWEEN_STATIONS = 20;
const TRACK_HEIGHT = 8;
const TRACK_WIDTH = 168;
const PHOTO_SHAPE = 4 / 3;

const ROW: ViewStyle = { flexDirection: 'row', alignItems: 'stretch', gap: 12 };
const RAIL: ViewStyle = { width: NODE, alignItems: 'center' };
const LINE: ViewStyle = { flex: 1, width: LINE_WIDTH, backgroundColor: semantic.hairline };
const TRACK: ViewStyle = { flexDirection: 'row', maxWidth: TRACK_WIDTH, marginTop: 8 };

/**
 * « Le fil du jour » (MASTER.md § 7.4): the day of a child from top to bottom as it happened, a
 * line linking round stations. A usual meal draws a gauge, a usual nap a bar; what was typed in
 * other words is shown as it is. Only what asks for attention takes a colour.
 */
export function DayThread({ entry, presence, onStation }: DayThreadProps) {
  const { t } = useTranslation();
  return <Thread stations={stationsOf(entry, presence, t)} entry={entry} onStation={onStation} />;
}

interface ThreadProps {
  stations: Station[];
  /** Whose day it is, for the photo to say so. */
  entry?: DayTold;
  onStation?: (station: StationName) => void;
}

/** Stations one under the other, a line from each to the next. Nothing without a station. */
export function Thread({ stations, entry, onStation }: ThreadProps) {
  if (stations.length === 0) return null;
  return (
    <View>
      {stations.map((station, index) => (
        <StationRow
          key={station.name}
          station={station}
          entry={entry}
          isLast={index === stations.length - 1}
          onPress={onStation ? () => onStation(station.name) : undefined}
        />
      ))}
    </View>
  );
}

interface StationRowProps {
  station: Station;
  entry?: DayTold;
  isLast: boolean;
  onPress?: () => void;
}

function StationRow({ station, entry, isLast, onPress }: StationRowProps) {
  const { t } = useTranslation();
  const { name, title, words, photoUrl } = station;
  const testID = `station-${name}`;
  const row = (
    <>
      <View style={RAIL}>
        <Node station={station} />
        {isLast ? null : <View style={LINE} />}
      </View>
      <View style={{ flex: 1, paddingTop: 4, paddingBottom: isLast ? 0 : BETWEEN_STATIONS }}>
        <Told station={station} />
        {photoUrl && entry ? <Photo address={photoUrl} entry={entry} /> : null}
      </View>
    </>
  );
  const said = t('common.labelled', { label: title, value: words });
  if (onPress) {
    return (
      <Tap testID={testID} onPress={onPress} accessibilityLabel={said} style={ROW}>
        {row}
      </Tap>
    );
  }
  // A photo says itself: it is the image a screen reader stops on.
  const heard = photoUrl ? { accessible: false } : { accessible: true, accessibilityLabel: said };
  return (
    <View testID={testID} {...heard} style={ROW}>
      {row}
    </View>
  );
}

function Node({ station: { icon, role } }: { station: Station }) {
  return (
    <View
      style={{
        width: NODE,
        height: NODE,
        borderRadius: RADIUS_PX.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: role ? statusColors[role].bg : semantic.sunken,
      }}
    >
      <Icon name={icon} size={NODE_ICON} color={role ? statusColors[role].fg : semantic.text} />
    </View>
  );
}

/** The words of a station, and the quantity they speak of when it is a usual one. */
function Told({ station }: { station: Station }) {
  const { title, words, isTitled, role, gauge, bar } = station;
  return (
    <>
      {isTitled ? (
        <Text variant="hint" tone="muted">
          {title}
        </Text>
      ) : null}
      {words ? <Written tone={role ?? 'default'}>{words}</Written> : null}
      {gauge === undefined ? null : <Gauge filled={gauge} />}
      {bar === undefined ? null : <Bar share={bar} />}
    </>
  );
}

/** A screen reader skips the drawing: the sentence above says the same. */
function Unseen({
  children,
  style,
  testID,
}: {
  children: ReactNode;
  style: ViewStyle;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={style}
    >
      {children}
    </View>
  );
}

/** How much of the meal was eaten, in four segments: a quantity, in a calm colour. */
function Gauge({ filled }: { filled: number }) {
  return (
    <Unseen style={{ ...TRACK, gap: 4 }}>
      {Array.from({ length: GAUGE_SEGMENTS }, (_, segment) => (
        <View
          key={segment}
          testID="gauge-segment"
          style={{
            flex: 1,
            height: TRACK_HEIGHT,
            borderRadius: RADIUS_PX.pill,
            backgroundColor: segment < filled ? statusColors.neutral.dot : semantic.hairline,
          }}
        />
      ))}
    </Unseen>
  );
}

/** How long the nap lasted, against the longest one: always in the colour of rest. */
function Bar({ share }: { share: number }) {
  return (
    <Unseen
      testID="nap-bar"
      style={{
        ...TRACK,
        height: TRACK_HEIGHT,
        borderRadius: RADIUS_PX.pill,
        overflow: 'hidden',
        backgroundColor: statusColors.rest.bg,
      }}
    >
      <View
        testID="nap-bar-fill"
        style={{
          width: `${Math.round(share * 100)}%`,
          borderRadius: RADIUS_PX.pill,
          backgroundColor: statusColors.rest.dot,
        }}
      />
    </Unseen>
  );
}

function Photo({ address, entry }: { address: string; entry: DayTold }) {
  const { t } = useTranslation();
  return (
    <Image
      source={{ uri: address }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('journal.photoOf', {
        name: entry.studentName,
        day: formatLongDay(entry.date),
      })}
      resizeMode="cover"
      style={{
        width: '100%',
        aspectRatio: PHOTO_SHAPE,
        borderRadius: RADIUS_PX.control,
        backgroundColor: semantic.sunken,
      }}
    />
  );
}

const WAITING = ['46%', '72%', '58%', '38%', '64%'] as const;

/** While the day is read: the shape of a thread, five stations (pages/accueil-parent.md). */
export function DayThreadSkeleton() {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
      {WAITING.map((width, index) => (
        <View key={width} testID="station-skeleton" style={ROW}>
          <View style={RAIL}>
            <Skeleton width={NODE} height={NODE} shape="circle" />
            {index === WAITING.length - 1 ? null : <View style={LINE} />}
          </View>
          <View style={{ flex: 1, paddingTop: 8, paddingBottom: BETWEEN_STATIONS }}>
            <Skeleton width={width} height={16} />
          </View>
        </View>
      ))}
    </View>
  );
}
