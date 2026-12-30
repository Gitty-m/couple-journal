import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../api/auth.api.js';
import { onUnauthorized } from '../api/http.js';
import { usersApi } from '../api/users.api.js';
import { ownStore } from '../utils/ownStore.js';
import { tellWorkerWho } from '../features/offline/offlineWorker.js';
import { forgetHere } from '../features/reminders/pushReminders.js';
import { markSignedIn } from '../utils/returningVisitor.js';
import { announceSession, onSessionElsewhere } from '../utils/sessionAcrossTabs.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

/** The parts of the community the server can switch off. Until it says otherwise, they're on. */
const ALL_FEATURES = { stories: true, tags: true, explore: true };

/**
 * How a session ends on this device. `forgetUserHere(userId)`: this tab forgets whoever was signed in, what it shows
 * and that user's things kept here (drafts, the lock; another tab may have erased them already: nothing is lost by doing
 * it twice). `endedHere({ deleted })`: for when the server has already ended the session (a sign-out, a deleted
 * account): clears this device with no further call to the server, and tells the journal's other tabs here.
 */
function useEndingHere({ user, signedInAs, identity, setUser, setAccountLinked }) {
  const forgetUserHere = useCallback(
    (userId) => {
      identity.current += 1;
      signedInAs.current = null; // a refresh that is refused from here on is no surprise
      if (userId) ownStore.clear(userId);
      markSignedIn(); // the guards then lead to login, also when this session came from the cookie
      setUser(null);
      setAccountLinked(false);
    },
    [identity, signedInAs, setUser, setAccountLinked],
  );

  const endedHere = useCallback(
    ({ deleted = false } = {}) => {
      forgetHere().catch(() => {}); // the reminders of whoever signed out stop on this device
      forgetUserHere(user?.id);
      announceSession(null, { deleted });
    },
    [user, forgetUserHere],
  );

  return { forgetUserHere, endedHere };
}

/**
 * Another tab of the journal here signed out, or signed in as someone else: the sign-in is shared, so this one follows at
 * once rather than at its next refresh. Signed in as the same one: nothing changes. `signedInAs` (a ref): who this tab
 * shows; `forgetUserHere(userId)`: clears this tab, and that user's things on this device; `start`: asks who is signed in.
 */
function useFollowOtherTabs(signedInAs, forgetUserHere, start) {
  const showToast = useToast();
  useEffect(
    () =>
      onSessionElsewhere((userId, { deleted }) => {
        const shown = signedInAs.current;
        if (userId === shown) return;
        if (shown) {
          // Whoever signed out there erased their things here too; someone else signing in erases nothing, as here
          forgetUserHere(userId === null ? shown : null);
          if (userId) showToast('בחלון אחר נכנסו לחשבון אחר');
          else showToast(deleted ? 'החשבון נמחק בחלון אחר' : 'יצאת מהחשבון בחלון אחר');
        }
        if (userId) start(); // who that is, from the server, as on opening the journal
      }),
    [signedInAs, forgetUserHere, start, showToast],
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isNewUser, setIsNewUser] = useState(false);
  const [accountLinked, setAccountLinked] = useState(false);
  const [googleClientId, setGoogleClientId] = useState(null);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [features, setFeatures] = useState(ALL_FEATURES);
  const [initializing, setInitializing] = useState(true);
  const [startError, setStartError] = useState(null);
  const showToast = useToast();
  // Who is signed in here as this tab shows it, at once (state changes only on the next render).
  const signedInAs = useRef(null);
  // Counts each change of who is signed in here: an answer asked for before one (who is signed in, the profile) is
  // about someone who may not be here any more, so it doesn't land.
  const identity = useRef(0);

  useEffect(() => {
    signedInAs.current = user?.id ?? null;
  }, [user]);

  // Once it's known who is signed in, what is kept here for offline is theirs alone (features/offline).
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!initializing) tellWorkerWho(userId);
  }, [initializing, userId]);

  /** Who is signed in here. Only "nobody" (401) is an answer: anything else isn't known yet, and the guards say so. */
  const start = useCallback(async () => {
    const asked = identity.current;
    const [me, cfg] = await Promise.allSettled([usersApi.getMe(), authApi.getConfig()]);
    if (asked !== identity.current) return;
    if (me.status === 'rejected' && me.reason.status !== 401) {
      setStartError(me.reason);
      return;
    }
    if (me.status === 'fulfilled') setUser(me.value.user);
    if (cfg.status === 'fulfilled') {
      setGoogleClientId(cfg.value.googleClientId);
      setAiAvailable(cfg.value.aiAvailable);
      setFeatures({ ...ALL_FEATURES, ...cfg.value.features });
    }
    setStartError(null);
    setInitializing(false);
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  /**
   * Each sign-in method resolves to { user, isNewUser, linked }. Setting the user makes the
   * <GuestOnly> guard redirect away from login/register (see router/guards.jsx).
   */
  const handleSignIn = useCallback(async (promise) => {
    const result = await promise;
    identity.current += 1;
    setIsNewUser(Boolean(result.isNewUser));
    setAccountLinked(Boolean(result.linked));
    setUser(result.user);
    markSignedIn();
    announceSession(result.user.id);
    return result;
  }, []);

  const register = useCallback((credentials) => handleSignIn(authApi.register(credentials)), [handleSignIn]);
  const login = useCallback((credentials) => handleSignIn(authApi.login(credentials)), [handleSignIn]);
  const recover = useCallback((details) => handleSignIn(authApi.recover(details)), [handleSignIn]);
  const loginWithGoogle = useCallback(
    (credential) => handleSignIn(authApi.loginWithGoogle(credential)),
    [handleSignIn],
  );

  const dismissAccountLinked = useCallback(() => setAccountLinked(false), []);

  const { forgetUserHere, endedHere } = useEndingHere({ user, signedInAs, identity, setUser, setAccountLinked });

  // The session ended while the app was open (it expired, or was ended from another device). The guards lead to the
  // login page and back here afterwards. Of the requests refused together, only the first one says so. The drafts and
  // the lock kept here stay, so whoever it is can sign in again and go on; the offline copy goes, as on any sign-out.
  useEffect(
    () =>
      onUnauthorized(() => {
        if (!signedInAs.current) return;
        forgetUserHere(null);
        showToast('ההתחברות פגה. נכנסים מחדש');
      }),
    [forgetUserHere, showToast],
  );

  /**
   * Signs out once the server has ended the session (`everywhere`: every device's). Until then nothing here changes and
   * the failure is thrown, so no one is told they signed out while the session still works, and nothing kept on this
   * device (the lock among it) is erased. A session the server no longer knows (401) is over already.
   */
  const logout = useCallback(
    async ({ everywhere = false } = {}) => {
      try {
        await (everywhere ? authApi.logoutEverywhere() : authApi.logout());
      } catch (err) {
        if (err.status !== 401) throw err;
      }
      endedHere();
    },
    [endedHere],
  );

  useFollowOtherTabs(signedInAs, forgetUserHere, start);

  const updateProfile = useCallback(async (profile) => {
    const asked = identity.current;
    const { user: updated } = await usersApi.updateMe(profile);
    if (asked === identity.current) setUser(updated);
    return updated;
  }, []);

  /** Reloads the user, e.g. after pairing filled in their name. */
  const refreshUser = useCallback(async () => {
    const asked = identity.current;
    const { user: fresh } = await usersApi.getMe();
    if (asked === identity.current) setUser(fresh);
    return fresh;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isNewUser,
      /** This sign-in linked Google to an account that had a password (see LinkedAccountNotice). */
      accountLinked,
      dismissAccountLinked,
      initializing,
      /** Why it isn't known who is signed in (no connection), and how to ask again. */
      startError,
      start,
      googleClientId,
      /** The server can ask AI for the import's titles (only when the user chooses it, see PhotoPicker). */
      aiAvailable,
      /** { stories, tags, explore }: what is off isn't shown at all. */
      features,
      register,
      login,
      recover,
      loginWithGoogle,
      logout,
      /** After the server ended the session by itself (the account was deleted): clears this device, asks nothing. */
      endedHere,
      updateProfile,
      refreshUser,
    }),
    [
      user,
      isNewUser,
      accountLinked,
      dismissAccountLinked,
      initializing,
      startError,
      start,
      googleClientId,
      aiAvailable,
      features,
      register,
      login,
      recover,
      loginWithGoogle,
      logout,
      endedHere,
      updateProfile,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
