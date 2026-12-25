import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Avatar, colors, fonts, radius } from '@klasso/ui-mobile';
import { listOf } from '@/lib/i18n/punctuation';

interface StudentRowProps {
  student: { id: string; firstName: string; lastName: string; className: string | null };
}

/**
 * A pupil in a list, which opens their file. The link gives its press to the element it
 * holds: a Pressable, since a plain View ignores it on a phone. Its style stays an object,
 * which the link merges with its own.
 */
export function StudentRow({ student }: StudentRowProps) {
  const { t } = useTranslation();
  const { id, firstName, lastName } = student;
  const className = student.className ?? t('children.noClass');
  return (
    <Link href={{ pathname: '/(app)/students/[id]', params: { id } }} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={listOf([`${firstName} ${lastName}`, className])}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 12,
          marginBottom: 10,
        }}
      >
        <Avatar initials={`${firstName[0] ?? ''}${lastName[0] ?? ''}`} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15, fontFamily: fonts.bodySemibold, color: colors.ink[900] }}>
            {lastName} {firstName}
          </Text>
          <Text
            style={{ fontSize: 12, color: colors.ink[500], marginTop: 2, fontFamily: fonts.body }}
            numberOfLines={1}
          >
            {className}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}
