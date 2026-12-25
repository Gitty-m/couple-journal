import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../api/auth.api.js';
import { onUnauthorized } from '../api/http.js';
import { usersApi } from '../api/users.api.js';
import { ownStore } from '../utils/ownStore.js';
import { tellWorkerWho } from '../features/offline/offlineWorker.js';
import { forgetHere } from '../features/reminders/pushReminders.js';
import { markSignedIn } from '../utils/returningVisitor.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

/** The parts of the community the server can switch off. Until it says otherwise, they're on. */
const ALL_FEATURES = { stories: true, tags: true, explore: true };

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
  const signedIn = useRef(false);

  useEffect(() => {
    signedIn.current = Boolean(user);
  }, [user]);

  // Once it's known who is signed in, what is kept here for offline is theirs alone (features/offline).
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!initializing) tellWorkerWho(userId);
  }, [initializing, userId]);

  // The session ended while the app was open (it expired, or was ended from another device). The guards lead to the
  // login page and back here afterwards. Of the requests refused together, only the first one says so.
  useEffect(
    () =>
      onUnauthorized(() => {
        if (!signedIn.current) return;
        signedIn.current = false;
        markSignedIn();
        setUser(null);
        showToast('ההתחברות פגה. נכנסים מחדש');
      }),
    [showToast],
  );

  /** Who is signed in here. Only "nobody" (401) is an answer: anything else isn't known yet, and the guards say so. */
  const start = useCallback(async () => {
    const [me, cfg] = await Promise.allSettled([usersApi.getMe(), authApi.getConfig()]);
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
    setIsNewUser(Boolean(result.isNewUser));
    setAccountLinked(Boolean(result.linked));
    setUser(result.user);
    markSignedIn();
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
      signedIn.current = false; // a refresh that is refused from here on is no surprise
      if (user) ownStore.clear(user.id);
      forgetHere().catch(() => {}); // the reminders of whoever signed out stop on this device
      markSignedIn(); // the guards then lead to login, also when this session came from the cookie
      setUser(null);
      setAccountLinked(false);
    },
    [user],
  );

  const updateProfile = useCallback(async (profile) => {
    const { user: updated } = await usersApi.updateMe(profile);
    setUser(updated);
    return updated;
  }, []);

  /** Reloads the user, e.g. after pairing filled in their name. */
  const refreshUser = useCallback(async () => {
    const { user: fresh } = await usersApi.getMe();
    setUser(fresh);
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
