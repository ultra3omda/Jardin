import { Fragment } from 'react';
import { ScrollView } from 'react-native';

import { Notice, NoticeLink, NoticeText } from '@/components/ui/notice';
import type { News } from '@/lib/billing/unpaid-news';

/**
 * What became of what was asked. A long list does not squeeze it, and however long it is itself, half
 * of the page is left to the list. The page of a pupil says who the parents are and what number to
 * call, or that nobody has an account.
 */
export function UnpaidNews({ news }: { news: News }) {
  const tone = news.isDone ? 'success' : 'info';
  return (
    <ScrollView
      style={{ flexGrow: 0, flexShrink: 0, maxHeight: '50%' }}
      contentContainerStyle={{ padding: 16, paddingBottom: 0 }}
    >
      <Notice tone={tone} text={news.lines.join('\n')}>
        {news.toSeeTo.map(({ text, pupils }) => (
          <Fragment key={text}>
            <NoticeText tone={tone} text={text} />
            {pupils.map(({ id, name }) => (
              <NoticeLink
                key={id}
                href={{ pathname: '/(app)/students/[id]', params: { id } }}
                text={name}
                withAnchor
              />
            ))}
          </Fragment>
        ))}
      </Notice>
    </ScrollView>
  );
}
