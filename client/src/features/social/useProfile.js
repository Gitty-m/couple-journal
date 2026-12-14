import { useState } from 'react';
import { socialApi } from '../../api/social.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useSubmit } from '../../hooks/useSubmit.js';

/**
 * A profile's page, as the profile of the journal `as` may see it (or a visitor, without one): the profile itself
 * (`loaded`), the memories of a tab ('memories' or 'tagged'; `list`), and its stories once they are opened.
 */
export function useProfile(handle, as, tab) {
  const loaded = useAsyncData(() => socialApi.profile(handle, as), [handle, as]);
  const list = useAsyncData(
    () => (tab === 'memories' ? socialApi.profileMemories(handle, as) : socialApi.profileTagged(handle, as)),
    [handle, as, tab],
  );
  const [stories, setStories] = useState(null);

  const more = useSubmit(async () => {
    const older = await socialApi.profileMemories(handle, as, list.data.nextBefore);
    list.setData((l) => ({ items: [...l.items, ...older.items], nextBefore: older.nextBefore }));
  });

  const openStories = useSubmit(async () => setStories(await socialApi.profileStories(handle, as)));
  const closeStories = () => {
    setStories(null);
    loaded.setData((p) => ({ ...p, stories: { ...p.stories, unseen: false } }));
  };

  const setFollowing = (following) =>
    loaded.setData((p) => ({
      ...p,
      isFollowing: following,
      stats: { ...p.stats, followers: p.stats.followers + (following ? 1 : -1) },
    }));

  /** Both, so that trying again brings the whole page. */
  const reload = () => {
    loaded.reload();
    list.reload();
  };

  return { loaded: { ...loaded, reload }, list, more, stories, openStories, closeStories, setFollowing };
}
