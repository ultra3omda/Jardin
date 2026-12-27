import {
  DEFAULT_TIME_ZONE,
  RADIUS_PX,
  STATUS_SHAPE,
  isoDateIn,
  statusRoleOf,
} from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Icon, Skeleton, Text, semantic, statusColors, type StatusRole } from '@klasso/ui-mobile';
import type { OrganizationSummary } from '@/lib/api/commercial';
import { formatDay } from '@/lib/api/school-day';
import { DIRECTION_MEANING, directionOf } from './organization-state';

interface Step {
  name: 'registered' | 'direction' | 'contracts' | 'state';
  /** What the step is about. */
  title: string;
  /** Where it stands, in whole words. */
  words: string;
  /** What that means: its shape and its colour. */
  role: StatusRole;
}

/** The round mark of a step and the line to the next one: those of the thread of the day. */
const NODE = 32;
const NODE_ICON = 16;
const LINE_WIDTH = 2;
const BETWEEN_STEPS = 20;

const ROW: ViewStyle = { flexDirection: 'row', alignItems: 'stretch', gap: 12 };
const RAIL: ViewStyle = { width: NODE, alignItems: 'center' };
const LINE: ViewStyle = { flex: 1, width: LINE_WIDTH, backgroundColor: semantic.hairline };

/** The day a school was registered, on the clock that every new school is given. */
function registeredOn(createdAt: string): string | null {
  const moment = new Date(createdAt);
  if (Number.isNaN(moment.getTime())) return null;
  return formatDay(isoDateIn(DEFAULT_TIME_ZONE, moment));
}

/** From the day a school was registered to the day it opens, in the order it happens. */
function useSteps(organization: OrganizationSummary): Step[] {
  const { t } = useTranslation();
  const { status, contractsCount, createdAt } = organization;
  const direction = directionOf(organization);
  const day = registeredOn(createdAt);
  const registered: Step[] = day
    ? [{ name: 'registered', title: t('sales.registered'), words: day, role: 'positive' }]
    : [];
  return [
    ...registered,
    {
      name: 'direction',
      title: t('sales.direction.title'),
      words: t(`sales.direction.${direction}`),
      role: DIRECTION_MEANING[direction],
    },
    {
      name: 'contracts',
      title: t('sales.contracts'),
      words: String(contractsCount),
      role: contractsCount > 0 ? 'positive' : 'neutral',
    },
    {
      name: 'state',
      title: t('sales.status'),
      words: t(`sales.states.${status}`),
      role: statusRoleOf('tenant', status),
    },
  ];
}

/**
 * Where a school stands on its way to opening, from top to bottom: a line linking round marks,
 * as the thread of the day does (pages/console-klasso.md). Each step says how it stands by a
 * shape, a word and a colour.
 */
export function OrganizationSteps({ organization }: { organization: OrganizationSummary }) {
  const steps = useSteps(organization);
  return (
    <View>
      {steps.map((step, index) => (
        <StepRow key={step.name} step={step} isLast={index === steps.length - 1} />
      ))}
    </View>
  );
}

function StepRow({ step: { name, title, words, role }, isLast }: { step: Step; isLast: boolean }) {
  const { t } = useTranslation();
  const { bg, fg } = statusColors[role];
  return (
    <View
      testID={`step-${name}`}
      accessible
      accessibilityLabel={t('common.labelled', { label: title, value: words })}
      style={ROW}
    >
      <View style={RAIL}>
        <View
          style={{
            width: NODE,
            height: NODE,
            borderRadius: RADIUS_PX.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: bg,
          }}
        >
          <Icon name={STATUS_SHAPE[role]} size={NODE_ICON} color={fg} />
        </View>
        {isLast ? null : <View style={LINE} />}
      </View>
      <View style={{ flex: 1, paddingBottom: isLast ? 0 : BETWEEN_STEPS }}>
        <Text variant="hint" tone="muted">
          {title}
        </Text>
        <Text>{words}</Text>
      </View>
    </View>
  );
}

const WAITING = ['38%', '56%', '24%', '44%'] as const;

/** While a school is read: the shape of its steps. */
export function OrganizationStepsSkeleton() {
  return (
    <View>
      {WAITING.map((width, index) => (
        <View key={width} style={ROW}>
          <View style={RAIL}>
            <Skeleton width={NODE} height={NODE} shape="circle" />
            {index === WAITING.length - 1 ? null : <View style={LINE} />}
          </View>
          <View style={{ flex: 1, gap: 8, paddingTop: 4, paddingBottom: BETWEEN_STEPS }}>
            <Skeleton width="30%" height={12} />
            <Skeleton width={width} height={16} />
          </View>
        </View>
      ))}
    </View>
  );
}
