import { Link } from 'expo-router';
import { Pressable, ScrollView, Text } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import type { UnreachedPupil } from '@/lib/api/fees';
import type { News } from '@/lib/billing/unpaid-news';

/** What became of what was asked. However long it is, half of the page is left to the list. */
export function UnpaidNews({ news }: { news: News }) {
  return (
    <ScrollView
      style={{ flexGrow: 0, maxHeight: '50%' }}
      contentContainerStyle={{ padding: 16, paddingBottom: 0 }}
    >
      <Notice tone={news.isDone ? 'success' : 'info'} text={news.lines.join('\n')}>
        {news.unreached.map((pupil) => (
          <ToThePupil key={pupil.id} pupil={pupil} />
        ))}
      </Notice>
    </ScrollView>
  );
}

/** Their page says who the parents are, and what number to call. */
function ToThePupil({ pupil: { id, name } }: { pupil: UnreachedPupil }) {
  return (
    <Link href={{ pathname: '/(app)/students/[id]', params: { id } }} withAnchor asChild>
      <Pressable
        accessibilityRole="link"
        style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}
      >
        <Text
          style={{
            fontSize: 14,
            fontFamily: fonts.bodySemibold,
            color: colors.ink[900],
            textDecorationLine: 'underline',
          }}
        >
          {name}
        </Text>
      </Pressable>
    </Link>
  );
}
