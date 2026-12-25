import { ScrollView } from 'react-native';

import { Notice, NoticeLink } from '@/components/ui/notice';
import type { News } from '@/lib/billing/unpaid-news';

/**
 * What became of what was asked. However long it is, half of the page is left to the list. The page
 * of a pupil whose parents nothing gets to says who these are, and what number to call.
 */
export function UnpaidNews({ news }: { news: News }) {
  return (
    <ScrollView
      style={{ flexGrow: 0, maxHeight: '50%' }}
      contentContainerStyle={{ padding: 16, paddingBottom: 0 }}
    >
      <Notice tone={news.isDone ? 'success' : 'info'} text={news.lines.join('\n')}>
        {news.unreached.map(({ id, name }) => (
          <NoticeLink
            key={id}
            href={{ pathname: '/(app)/students/[id]', params: { id } }}
            text={name}
            withAnchor
          />
        ))}
      </Notice>
    </ScrollView>
  );
}
