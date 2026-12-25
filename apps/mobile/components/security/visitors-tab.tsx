import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { Fab } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  VISITOR_LOGS_KEY,
  deleteVisitorLog,
  useVisitorLogs,
  type VisitorLog,
} from '@/lib/api/security';
import { listOf } from '@/lib/i18n/punctuation';
import { useShownMoment } from './moment-fields';
import { RegisterCard } from './register-card';
import { VisitSheet } from './visit-sheet';

export function VisitorsTab() {
  const { t } = useTranslation();
  const list = useVisitorLogs();
  const shown = useShownMoment();
  const [isAdding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<VisitorLog | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('security.visitCount', { count })}
        searchLabel={t('security.searchVisitor')}
        empty={{
          icon: 'person-outline',
          title: t('security.noVisitor'),
          description: t('security.addVisitor'),
        }}
        loadError={t('security.visitorsNotLoaded')}
        renderItem={(visit) => <VisitCard visit={visit} onRemove={() => setRemoving(visit)} />}
      />
      <Fab label={t('security.newVisitor')} extended onPress={() => setAdding(true)} />
      {isAdding ? <VisitSheet onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <DeleteDialog
          title={t('security.removeVisit', whose(removing.visitorName))}
          consequence={t('security.visitLost', { moment: shown(removing.checkInAt) })}
          remove={() => deleteVisitorLog(removing.id)}
          refresh={[VISITOR_LOGS_KEY]}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}

function VisitCard({ visit, onRemove }: { visit: VisitorLog; onRemove: () => void }) {
  const { t } = useTranslation();
  const shown = useShownMoment();
  const { visitorName, badgeNumber, checkOutAt, reason } = visit;
  const cameIn = shown(visit.checkInAt);
  const details = [
    t('security.cameIn', { moment: cameIn }),
    badgeNumber && t('security.badgeNumber', { number: badgeNumber }),
    checkOutAt && t('security.wentOut', { moment: shown(checkOutAt) }),
  ];
  return (
    <RegisterCard
      title={visitorName}
      details={details.filter(Boolean).join(' · ')}
      text={reason}
      about={listOf([visitorName, cameIn])}
      onRemove={onRemove}
    />
  );
}
