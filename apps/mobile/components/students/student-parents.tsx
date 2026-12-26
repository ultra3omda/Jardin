import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Notice, Skeleton, StatusChip, Text, useDelayedFlag } from '@klasso/ui-mobile';
import { Tag } from '@/components/lists/tag';
import { WriteLink } from '@/components/messages/write-link';
import { PhoneLink } from '@/components/ui/phone-link';
import { useParentsOf, type ParentLink } from '@/lib/api/parent-relations';
import { useAuthStore } from '@/lib/auth/store';
import { emailText } from '@/lib/email-text';

/** Who the parents of a pupil are to the school, and how to reach them. */
export function StudentParents({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const { data: links, isLoading, refetch } = useParentsOf(studentId);

  if (isLoading) return <Waiting />;
  if (!links) {
    return (
      <Notice
        role="negative"
        accessibilityRole="alert"
        actionLabel={t('common.retry')}
        onAction={() => void refetch()}
      >
        {t('students.parentsNotLoaded')}
      </Notice>
    );
  }
  if (links.length === 0) {
    return (
      <Text variant="hint" tone="muted">
        {t('students.noParent')}
      </Text>
    );
  }
  return (
    <View style={{ gap: 16 }}>
      {links.map((link) => (
        <LinkedParent key={link.id} link={link} />
      ))}
    </View>
  );
}

/** Nothing for a short wait, then the shape of a parent (MASTER.md § 8). */
function Waiting() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 8 }}
    >
      <Skeleton width="50%" height={16} />
      <Skeleton width="35%" height={14} />
    </View>
  );
}

function LinkedParent({ link }: { link: ParentLink }) {
  const { t } = useTranslation();
  // Families never write to each other: the messages would refuse it.
  const isOfTheSchool = useAuthStore((s) => s.user?.role !== 'PARENT');
  const { firstName, lastName, isActive, email, phone } = link.parent;
  const name = `${firstName} ${lastName}`;
  return (
    <View style={{ gap: 4 }}>
      <Text variant="cardTitle">{name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text variant="hint" tone="muted">
          {t(`students.relations.${link.relationType}`)}
        </Text>
        {isActive && link.isPrimaryContact ? <Tag label={t('students.mainContact')} /> : null}
      </View>
      {email ? (
        <Text variant="hint" tone="muted">
          {emailText(email, t)}
        </Text>
      ) : null}
      {isActive ? null : <StatusChip role="neutral" label={t('accounts.closed')} />}
      {phone || (isActive && isOfTheSchool) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
          {phone ? <PhoneLink number={phone} /> : null}
          {isActive && isOfTheSchool ? (
            // A refusal is written under the link, not beside the number.
            <View style={{ flexShrink: 1 }}>
              <WriteLink to={link.parentUserId} name={name} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
