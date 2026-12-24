import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';
import { WriteLink } from '@/components/messages/write-link';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { Badge } from '@/components/ui/badge';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { PhoneLink } from '@/components/ui/phone-link';
import { useParentsOf, type ParentLink } from '@/lib/api/parent-relations';
import { useAuthStore } from '@/lib/auth/store';
import { emailText } from '@/lib/email-text';

const QUIET = { fontSize: 13, fontFamily: fonts.body, color: colors.ink[500] } as const;

/** Who the parents of a pupil are to the school, and how to reach them. */
export function StudentParents({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const { data: links, isLoading, refetch } = useParentsOf(studentId);

  if (isLoading) return <CardSkeleton height={56} />;
  if (!links) {
    const message = t('students.parentsNotLoaded');
    return <ChoicesNotLoaded message={message} onRetry={() => void refetch()} />;
  }
  if (links.length === 0) {
    return <Text style={[QUIET, { marginTop: 8 }]}>{t('students.noParent')}</Text>;
  }
  return links.map((link) => <LinkedParent key={link.id} link={link} />);
}

function LinkedParent({ link }: { link: ParentLink }) {
  const { t } = useTranslation();
  // Families never write to each other: the messages would refuse it.
  const isOfTheSchool = useAuthStore((s) => s.user?.role !== 'PARENT');
  const { firstName, lastName, isActive, email, phone } = link.parent;
  const name = `${firstName} ${lastName}`;
  return (
    <View style={{ marginTop: 12, gap: 2 }}>
      <Text style={{ fontSize: 15, fontFamily: fonts.bodySemibold, color: colors.ink[900] }}>
        {name}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text style={QUIET}>{t(`students.relations.${link.relationType}`)}</Text>
        {isActive && link.isPrimaryContact ? <Badge>{t('students.mainContact')}</Badge> : null}
      </View>
      {email ? <Text style={QUIET}>{emailText(email, t)}</Text> : null}
      {phone ? <PhoneLink number={phone} /> : null}
      {isActive ? null : <Badge>{t('accounts.closed')}</Badge>}
      {isActive && isOfTheSchool ? <WriteLink to={link.parentUserId} name={name} /> : null}
    </View>
  );
}
