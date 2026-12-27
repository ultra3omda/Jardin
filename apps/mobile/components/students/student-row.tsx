import { RADIUS_PX } from '@ecole-saas/shared';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Icon, Tap, Text, semantic } from '@klasso/ui-mobile';
import { Initials } from '@/components/lists/initials';
import { listOf } from '@/lib/i18n/punctuation';

interface StudentRowProps {
  student: { id: string; firstName: string; lastName: string; className: string | null };
}

/** A row of a list of people on a phone: a name and one line under it. */
const ROW_HEIGHT = 64;

const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  minHeight: ROW_HEIGHT,
  paddingHorizontal: 12,
  paddingVertical: 8,
  // The row keeps its distance from the next one by itself, in whatever list it is laid.
  marginBottom: 8,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  backgroundColor: semantic.card,
};

/**
 * A pupil in a list, which opens their file: the whole row answers to the finger. The link gives
 * its press to the element it holds, which has to answer to touches. Its style stays an object,
 * which the link merges with its own.
 */
export function StudentRow({ student }: StudentRowProps) {
  const { t } = useTranslation();
  const { id, firstName, lastName } = student;
  const name = `${firstName} ${lastName}`;
  const className = student.className ?? t('children.noClass');
  return (
    <Link href={{ pathname: '/(app)/students/[id]', params: { id } }} asChild>
      <Tap accessibilityRole="link" accessibilityLabel={listOf([name, className])} style={ROW}>
        <Initials firstName={firstName} lastName={lastName} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text>{name}</Text>
          <Text variant="hint" tone="muted">
            {className}
          </Text>
        </View>
        <Icon name="forward" tone="muted" />
      </Tap>
    </Link>
  );
}
