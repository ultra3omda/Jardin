import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Avatar, colors, radius } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import { useMyGrades } from '@/lib/api/evaluations';
import type { MyChild } from '@/lib/api/parent';
import { averageText } from '@/lib/grades/marks';
import { SectionTitle } from './section-title';

/** The children of a parent at a school that gives marks, each with where they stand. */
export function Pupils({ pupils }: { pupils: MyChild[] }) {
  const { t } = useTranslation();
  const { data: grades, isError, refetch } = useMyGrades();
  const averages = new Map(grades?.map(({ studentId, average }) => [studentId, average]));
  return (
    <>
      <SectionTitle>{t('home.children.mine')}</SectionTitle>
      {pupils.map((pupil) => (
        <Pupil key={pupil.id} pupil={pupil} average={averages.get(pupil.id) ?? null} />
      ))}
      {isError && !grades ? (
        <ChoicesNotLoaded
          message={t('home.children.averagesNotLoaded')}
          onRetry={() => void refetch()}
        />
      ) : null}
    </>
  );
}

function Pupil({ pupil, average }: { pupil: MyChild; average: number | null }) {
  const { t } = useTranslation();
  const { firstName, lastName, className } = pupil;
  return (
    <View
      accessible
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Avatar initials={`${firstName.charAt(0)}${lastName.charAt(0)}`} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {`${firstName} ${lastName}`}
        </Text>
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
          {className ?? t('children.noClass')}
        </Text>
        {average === null ? null : (
          <Text style={{ fontSize: 12, color: colors.ink[700], marginTop: 2 }}>
            {t('classes.average', { value: averageText(average) })}
          </Text>
        )}
      </View>
    </View>
  );
}
