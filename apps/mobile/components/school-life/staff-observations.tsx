import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, StatusChip, haptic } from '@klasso/ui-mobile';
import {
  OBSERVATIONS_KEY,
  deleteObservation,
  shareObservation,
  useObservations,
  type Observation,
} from '@/lib/api/observations';
import { ConfirmedAction } from './confirmed-action';
import { ObservationCard } from './observation-card';
import { PagedCards } from './paged-cards';

interface Asked {
  action: 'share' | 'delete';
  observation: Observation;
}

/** What the staff wrote about the pupils; who may change it can share it and remove it. */
export function StaffObservations() {
  const { t } = useTranslation();
  const list = useObservations();
  const [asked, setAsked] = useState<Asked | null>(null);
  const close = () => setAsked(null);

  return (
    <View>
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure={t('observations.notLoaded')}
        empty={{
          // No picture is drawn for this page: it keeps its icon (ADR 0019).
          icon: 'eye-outline',
          title: t('observations.none'),
          description: t('observations.noneForStaff'),
        }}
        nextLabel={t('observations.earlier')}
      >
        {(observation) => (
          <ObservationCard
            observation={observation}
            actions={
              <StaffActions
                observation={observation}
                onAsk={(action) => {
                  // The hand is warned before the question that removes.
                  if (action === 'delete') haptic('warning');
                  setAsked({ action, observation });
                }}
              />
            }
          />
        )}
      </PagedCards>
      {asked?.action === 'share' ? <Sharing {...asked} onClose={close} /> : null}
      {asked?.action === 'delete' ? <Removal {...asked} onClose={close} /> : null}
    </View>
  );
}

function StaffActions({
  observation: { title, visibleToParent, canChange },
  onAsk,
}: {
  observation: Observation;
  onAsk: (action: Asked['action']) => void;
}) {
  const { t } = useTranslation();
  const sharing = visibleToParent ? t('observations.hide') : t('observations.share');
  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      {/* Shared is done; kept for the team asks nothing of anybody. */}
      <StatusChip
        role={visibleToParent ? 'positive' : 'neutral'}
        label={visibleToParent ? t('observations.visible') : t('observations.staffOnly')}
        accessibilityLiveRegion="polite"
      />
      {canChange ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Button
            label={sharing}
            accessibilityLabel={t('common.labelled', { label: sharing, value: title })}
            variant="secondary"
            onPress={() => onAsk('share')}
          />
          <Button
            label={t('common.delete')}
            accessibilityLabel={t('common.labelled', {
              label: t('common.delete'),
              value: title,
            })}
            variant="ghost"
            onPress={() => onAsk('delete')}
          />
        </View>
      ) : null}
    </View>
  );
}

interface QuestionProps {
  observation: Observation;
  onClose: () => void;
}

/** Asks before the parents are told about an observation: that cannot be taken back. */
function Sharing({ observation, onClose }: QuestionProps) {
  const { t } = useTranslation();
  const { id, title, studentName, visibleToParent: isShared } = observation;
  const about = { title, name: studentName };
  const texts = isShared
    ? {
        title: t('observations.hideQuestion'),
        message: t('observations.hideText', about),
        confirmLabel: t('observations.hideAction'),
        notDone: t('observations.stillShared'),
      }
    : {
        title: t('observations.shareQuestion'),
        message: t('observations.shareText', about),
        confirmLabel: t('observations.shareAction'),
        notDone: t('observations.stillPrivate'),
      };
  return (
    <ConfirmedAction
      {...texts}
      act={() => shareObservation(id, !isShared)}
      outdates={OBSERVATIONS_KEY}
      onClose={onClose}
    />
  );
}

/** Asks before an observation disappears, for the parents too when they can read it. */
function Removal({ observation, onClose }: QuestionProps) {
  const { t } = useTranslation();
  const { id, title, studentName, visibleToParent } = observation;
  const about = { title, name: studentName };
  return (
    <ConfirmedAction
      title={t('observations.removeQuestion')}
      message={
        visibleToParent
          ? t('observations.removeShared', about)
          : t('observations.removePrivate', about)
      }
      confirmLabel={t('common.delete')}
      destructive
      act={() => deleteObservation(id)}
      outdates={OBSERVATIONS_KEY}
      notDone={t('observations.notRemoved')}
      onClose={onClose}
    />
  );
}
