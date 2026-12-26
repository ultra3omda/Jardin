import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@klasso/ui-mobile';
import type { MyChild } from '@/lib/api/parent';
import type { ChildPresence } from '@/lib/dashboard/child-presence';
import { Portrait } from './child-choice';

interface ChildNameProps {
  pupil: MyChild;
  /** Where a school has classes: said also when the child has none. */
  showsClass?: boolean;
}

/** Whose day it is: the photo or the initials, « Prénom Nom », and the class. */
export function ChildName({ pupil, showsClass = false }: ChildNameProps) {
  const { t } = useTranslation();
  const { firstName, lastName, className } = pupil;
  const place = showsClass ? (className ?? t('children.noClass')) : className;
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Portrait pupil={pupil} size={44} />
      <View style={{ flex: 1 }}>
        <Text variant="cardTitle">{`${firstName} ${lastName}`}</Text>
        {place ? (
          <Text variant="hint" tone="muted">
            {place}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** What is known of the presence when it cannot be told child by child. */
export function PresenceNote({ presence }: { presence: ChildPresence }) {
  const { t } = useTranslation();
  if (presence.known === 'status') return null;
  const words =
    presence.known === 'notCalled'
      ? t('home.notes.notCalled')
      : `${t('common.shownOf', { shown: presence.present, total: presence.total })} ${t('home.notes.childrenPresent')}`;
  return (
    <Text variant="hint" tone="muted">
      {words}
    </Text>
  );
}
