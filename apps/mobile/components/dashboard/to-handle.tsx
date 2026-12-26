import { RADIUS_PX, STATUS_SHAPE } from '@ecole-saas/shared';
import { Fragment } from 'react';
import { View } from 'react-native';

import { Card, Icon, Tap, Text, semantic, statusColors } from '@klasso/ui-mobile';
import type { HandleLine } from '@/lib/dashboard/to-handle';
import { listOf } from '@/lib/i18n/punctuation';
import { useOpenScreen } from '@/lib/open-screen';
import { Arriving } from './arriving';
import { SectionTitle } from './section-title';

interface ToHandleProps {
  title: string;
  lines: HandleLine[];
  /** What to say when nothing waits. Left out, the whole part is left out with its lines. */
  whenEmpty?: string;
}

/** A line is pressed with one hand (MASTER.md § 3). */
const LINE_HEIGHT = 56;
const MARK = 32;
const MARK_ICON = 16;

/**
 * What waits for somebody, the gravest first: the one card of the first screen. Each line says
 * how grave it is by a shape and a colour, and leads to the page about its subject.
 */
export function ToHandle({ title, lines, whenEmpty }: ToHandleProps) {
  if (lines.length === 0 && !whenEmpty) return null;
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {lines.length === 0 ? (
          <NothingWaits text={whenEmpty ?? ''} />
        ) : (
          lines.map((line, index) => (
            <Fragment key={line.id}>
              {index > 0 ? (
                <View style={{ height: 1, backgroundColor: semantic.hairline }} />
              ) : null}
              <Arriving index={index}>
                <Line line={line} />
              </Arriving>
            </Fragment>
          ))
        )}
      </Card>
    </>
  );
}

function Mark({ role }: { role: 'positive' | HandleLine['role'] }) {
  return (
    <View
      style={{
        width: MARK,
        height: MARK,
        borderRadius: RADIUS_PX.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: statusColors[role].bg,
      }}
    >
      <Icon name={STATUS_SHAPE[role]} size={MARK_ICON} color={statusColors[role].fg} />
    </View>
  );
}

function NothingWaits({ text }: { text: string }) {
  return (
    <View
      accessible
      style={{ minHeight: LINE_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 12 }}
    >
      <Mark role="positive" />
      <Text style={{ flex: 1 }}>{text}</Text>
    </View>
  );
}

function Line({ line: { role, title, detail, verb, route } }: { line: HandleLine }) {
  const openScreen = useOpenScreen();
  const said = listOf([title, detail, verb].filter((part): part is string => !!part));
  return (
    <Tap
      onPress={() => openScreen(route)}
      accessibilityLabel={said}
      style={{
        minHeight: LINE_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        borderRadius: RADIUS_PX.control,
      }}
    >
      <Mark role={role} />
      <View style={{ flex: 1 }}>
        <Text variant="cardTitle">{title}</Text>
        {detail ? (
          <Text variant="hint" tone="muted">
            {detail}
          </Text>
        ) : null}
      </View>
      <Verb label={verb} />
    </Tap>
  );
}

/** What the line does, drawn as the outlined button it stands for: the line itself is pressed. */
function Verb({ label }: { label: string }) {
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: semantic.control,
        borderRadius: RADIUS_PX.control,
        paddingVertical: 6,
        paddingHorizontal: 12,
        backgroundColor: semantic.card,
      }}
    >
      <Text variant="hintStrong">{label}</Text>
    </View>
  );
}
