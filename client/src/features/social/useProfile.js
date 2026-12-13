import { useEffect, useState } from 'react';
import { socialApi } from '../../api/social.api.js';

/**
 * A profile's page, as the profile of the journal `as` may see it (or a visitor, without one): the profile itself, the
 * memories of a tab ('memories' or 'tagged'), and its stories once they are opened.
 */
export function useProfile(handle, as, tab) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [list, setList] = useState({ items: null, nextBefore: null });
  const [stories, setStories] = useState(null);

  useEffect(() => {
    let active = true;
    setProfile(null);
    setError(null);
    socialApi.profile(handle, as).then(
      (p) => active && setProfile(p),
      (err) => active && setError(err),
    );
    return () => {
      active = false;
    };
  }, [handle, as]);

  useEffect(() => {
    let active = true;
    setList({ items: null, nextBefore: null });
    const load = tab === 'memories' ? socialApi.profileMemories(handle, as) : socialApi.profileTagged(handle, as);
    load.then(
      (r) => active && setList(r),
      () => active && setList({ items: [], nextBefore: null }),
    );
    return () => {
      active = false;
    };
  }, [handle, as, tab]);

  const loadMore = async () => {
    const more = await socialApi.profileMemories(handle, as, list.nextBefore);
    setList((l) => ({ items: [...l.items, ...more.items], nextBefore: more.nextBefore }));
  };

  const openStories = async () => setStories(await socialApi.profileStories(handle, as));
  const closeStories = () => {
    setStories(null);
    setProfile((p) => ({ ...p, stories: { ...p.stories, unseen: false } }));
  };

  const setFollowing = (following) =>
    setProfile((p) => ({
      ...p,
      isFollowing: following,
      stats: { ...p.stats, followers: p.stats.followers + (following ? 1 : -1) },
    }));

  return { profile, error, list, loadMore, stories, openStories, closeStories, setFollowing };
}
