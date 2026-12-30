import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { coupleApi } from '../api/couple.api.js';
import { spacesApi } from '../api/spaces.api.js';
import { keepJournal } from '../features/offline/offlineWorker.js';
import { useAuth } from './AuthContext.jsx';

const SpaceContext = createContext(null);

/** Which journal the user is looking at: 'couple' (shared, "שלנו") or 'personal' ("שלי"). */
const MODE_KEY = 'zugi:space-mode';

const KEEP_AFTER_MS = 2000;

function readMode() {
  try {
    return localStorage.getItem(MODE_KEY) === 'personal' ? 'personal' : 'couple';
  } catch {
    return 'couple';
  }
}

function saveMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Storage may be unavailable (private mode); remembering the choice is only a convenience.
  }
}

/**
 * The signed-in user's spaces: their personal journal, and the couple journal once paired.
 * Pages read `currentSpace` to know where to load and save content.
 */
export function SpaceProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const ownRelationshipStart = user?.relationshipStart ?? null;
  const [spaces, setSpaces] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setModeState] = useState(readMode);

  // Whose journals are shown now: a list that comes back after someone else signed in here is not theirs.
  const shownFor = useRef(userId);
  useEffect(() => {
    shownFor.current = userId;
  }, [userId]);

  // Keeps the current list while reloading, so a background refresh never blanks the screen.
  const reloadSpaces = useCallback(async () => {
    const askedFor = shownFor.current;
    try {
      const list = await spacesApi.list();
      if (askedFor !== shownFor.current) return;
      setSpaces(list);
      setError(null);
    } catch (err) {
      if (askedFor === shownFor.current) setError(err);
    }
  }, []);

  useEffect(() => {
    setSpaces(null);
    if (userId) reloadSpaces();
  }, [userId, reloadSpaces]);

  // Once, when the journals are known and the page had time to load what it shows: they open here offline from now on
  const spaceIds = spaces?.map(({ id }) => id).join();
  useEffect(() => {
    if (!userId || !spaceIds) return undefined;
    const timer = setTimeout(() => keepJournal(userId, spaceIds.split(',')), KEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [userId, spaceIds]);

  /** Updates what the couple shares (e.g. relationshipStart). Both partners see the change. */
  const updateCoupleProfile = useCallback(async (profile) => {
    const updated = await coupleApi.update(profile);
    setSpaces((list) => list.map((s) => (s.id === updated.id ? updated : s)));
    return updated;
  }, []);

  const setMode = useCallback((next) => {
    setModeState(next);
    saveMode(next);
  }, []);

  const value = useMemo(() => {
    const personalSpace = spaces?.find((s) => s.type === 'personal') ?? null;
    const coupleSpace = spaces?.find((s) => s.type === 'couple') ?? null;
    const partner = coupleSpace?.members.find((m) => m.id !== userId) ?? null;
    const currentSpace = mode === 'couple' && coupleSpace ? coupleSpace : personalSpace;
    const isPrivate = Boolean(coupleSpace) && currentSpace?.type === 'personal';
    const isSharedItem = (item) => Boolean(coupleSpace) && item.spaceId === coupleSpace.id;
    // The partner's name when they created `item`.
    const authorOf = (item) => (partner && item.createdBy === partner.id ? partner.name || 'בן/בת הזוג' : null);

    return {
      spaces,
      error,
      personalSpace,
      coupleSpace,
      partner,
      currentSpace,
      /** When the couple got together: shared once paired, the user's own entry before that. */
      relationshipStart: coupleSpace ? coupleSpace.relationshipStart : ownRelationshipStart,
      isShared: currentSpace?.type === 'couple',
      /**
       * Paired and looking at the personal journal. It shows the user's private items
       * plus everything shared (the server lists both); new items stay private unless shared.
       */
      isPrivate,
      setMode,
      reloadSpaces,
      updateCoupleProfile,
      /** Whether `item` lives in the couple journal, i.e. the partner sees it too. */
      isSharedItem,
      /** In the personal journal: whether the journal `spaceId` isn't open to this user any more (disconnected). */
      isGone: (spaceId) => currentSpace?.type === 'personal' && !spaces.some(({ id }) => id === spaceId),
      /** Where a new item goes: the current journal, or the couple journal when the user chose to share it. */
      spaceIdForNew: (shareWithCouple) => (shareWithCouple && coupleSpace ? coupleSpace : currentSpace).id,
      /**
       * A short note on whose item this is: the partner's name when they added it, and in the
       * personal journal "משותף" on shared items so it's clear the partner sees them.
       */
      itemLabel: (item) => {
        const author = authorOf(item);
        if (isPrivate && isSharedItem(item)) return author ? `משותף · ${author}` : 'משותף';
        return author;
      },
    };
  }, [spaces, error, mode, userId, ownRelationshipStart, setMode, reloadSpaces, updateCoupleProfile]);

  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

export function useSpace() {
  const ctx = useContext(SpaceContext);
  if (!ctx) throw new Error('useSpace must be used inside <SpaceProvider>');
  return ctx;
}
