import { useState } from 'react';
import { feedApi } from '../../api/feed.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { mergeFeed } from './mergeFeed.js';

/** The memories of one of the feeds (`tab`: 'following' or 'explore'), a page at a time. */
export function useFeed(spaceId, tab, version) {
  const [loadingMore, setLoadingMore] = useState(false);
  const {
    data: feed,
    error,
    setData: setFeed,
  } = useAsyncData(() => feedApi.get(spaceId, { tab }), [spaceId, tab], { version, merge: mergeFeed });

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = await feedApi.get(spaceId, { tab, before: feed.nextBefore });
      setFeed((f) => ({ items: [...f.items, ...page.items], nextBefore: page.nextBefore }));
    } finally {
      setLoadingMore(false);
    }
  };

  return { feed, error, loadingMore, loadMore };
}
