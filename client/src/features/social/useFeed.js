import { feedApi } from '../../api/feed.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { mergePages } from '../../utils/mergePages.js';

const merge = mergePages('publishedAt');

/** The memories of one of the feeds (`tab`: 'following' or 'explore'), a page at a time. */
export function useFeed(spaceId, tab, version) {
  const loaded = useAsyncData(() => feedApi.get(spaceId, { tab }), [spaceId, tab], { version, merge });
  const { data: feed, setData: setFeed } = loaded;

  const more = useSubmit(async () => {
    const page = await feedApi.get(spaceId, { tab, before: feed.nextBefore });
    setFeed((f) => ({ items: [...f.items, ...page.items], nextBefore: page.nextBefore }));
  });

  return { loaded, more };
}
