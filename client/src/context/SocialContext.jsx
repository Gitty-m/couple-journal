import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { notificationsApi } from '../api/notifications.api.js';
import { profileApi } from '../api/profile.api.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { useAutoRefresh } from '../hooks/useAutoRefresh.js';
import { useSpace } from './SpaceContext.jsx';

const SocialContext = createContext(null);

/** How often the notifications badge checks for news while the app is open. */
const UNREAD_REFRESH_MS = 30_000;

/**
 * The social identity of the journal the user is in: its profile ("שלי" personal or "שלנו" couple) and how
 * many notifications it hasn't read. Lives inside <AppLayout>, so it follows the journal switch.
 */
export function SocialProvider({ children }) {
  const { currentSpace } = useSpace();
  const spaceId = currentSpace?.id ?? null;
  const loadedProfile = useAsyncData(() => profileApi.get(spaceId), [spaceId]);
  const { data: profile, setData } = loadedProfile;
  const [unread, setUnread] = useState(0);

  const setProfile = useCallback((next) => setData(() => next), [setData]);

  const reloadProfile = useCallback(async () => {
    const fresh = await profileApi.get(spaceId);
    setProfile(fresh);
    return fresh;
  }, [spaceId, setProfile]);

  const refreshUnread = useCallback(async () => {
    try {
      setUnread((await notificationsApi.unreadCount(spaceId)).count);
    } catch {
      // Keep the last count; the badge is only a hint.
    }
  }, [spaceId]);

  useEffect(() => {
    let active = true;
    setUnread(0);
    notificationsApi.unreadCount(spaceId).then(
      (r) => active && setUnread(r.count),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [spaceId]);

  useAutoRefresh(refreshUnread, { intervalMs: UNREAD_REFRESH_MS });

  const value = useMemo(
    () => ({ spaceId, profile, loadedProfile, setProfile, reloadProfile, unread, setUnread, refreshUnread }),
    [spaceId, profile, loadedProfile, setProfile, reloadProfile, unread, refreshUnread],
  );
  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}

/** The social identity, or null on public pages opened signed out. */
export function useSocial() {
  return useContext(SocialContext);
}
