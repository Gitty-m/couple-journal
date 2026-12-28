import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ConfirmProvider } from '../../context/ConfirmContext.jsx';
import { SocialProvider } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAutoRefresh } from '../../hooks/useAutoRefresh.js';
import { useConnection } from '../../hooks/useConnection.js';
import { useReminders } from '../../features/reminders/useReminders.js';
import { usePageIn } from '../../features/motion/usePageIn.js';
import ErrorBoundary from '../common/ErrorBoundary.jsx';
import Modal from '../common/Modal.jsx';
import OfflineBar from '../common/OfflineBar.jsx';
import TopBar from './TopBar.jsx';
import BottomNav from './BottomNav.jsx';
import Sidebar from './Sidebar.jsx';
import StartScreen from './StartScreen.jsx';
import SkipLink, { skipTarget } from './SkipLink.jsx';
import AddMenu from './AddMenu.jsx';
import CommunityNav from './CommunityNav.jsx';
import { areaOf } from './navigation.js';
import LinkedAccountNotice from '../../features/auth/LinkedAccountNotice.jsx';
import EventForm from '../../features/events/EventForm.jsx';
import MemoryForm from '../../features/memories/MemoryForm.jsx';
import IdeaForm from '../../features/ideas/IdeaForm.jsx';
import SpaceSwitch from '../../features/spaces/SpaceSwitch.jsx';
import StoryComposer from '../../features/stories/StoryComposer.jsx';

/** How often a paired user's journal checks for the partner's changes while open. */
const SHARED_REFRESH_MS = 20_000;

/** Which dialog each `kind` opens, its title, and the form inside it. */
const DIALOGS = {
  add: { title: () => 'מה מוסיפים?' },
  event: { title: (item) => (item?.id ? 'עריכת אירוע' : 'אירוע חדש'), Form: EventForm, prop: 'event' },
  date: { title: () => 'דייט חדש', Form: EventForm, prop: 'event', preset: { type: 'date', yearly: false } },
  memory: { title: (item) => (item?.id ? 'עריכת חוויה' : 'חוויה חדשה'), Form: MemoryForm, prop: 'memory' },
  idea: { title: () => 'רעיון חדש', Form: IdeaForm, prop: 'idea' },
  story: { title: () => 'סטורי חדש', Form: StoryComposer, prop: 'story' },
};

export default function AppLayout() {
  const showToast = useToast();
  useReminders();
  const { currentSpace, coupleSpace, error: spacesError, reloadSpaces } = useSpace();
  const { pathname } = useLocation();
  const inCommunity = areaOf(pathname) === 'community';
  const pageIn = usePageIn(pathname);
  const [dialog, setDialog] = useState(null); // { kind, item }
  const [dataVersion, setDataVersion] = useState(0);

  const openDialog = useCallback((kind, item) => setDialog({ kind, item }), []);
  const refreshData = useCallback(() => setDataVersion((v) => v + 1), []);
  // Some changes inside a dialog apply right away (e.g. who sees a memory), so pages reload on close too.
  const closeDialog = useCallback(() => {
    setDialog(null);
    refreshData();
  }, [refreshData]);

  // Pick up the partner's changes (and pairing changes) when returning to the tab, and periodically once
  // paired: both journals show shared items (the personal one lists them too), so both need refreshing.
  const refreshAll = useCallback(() => {
    reloadSpaces();
    refreshData();
  }, [reloadSpaces, refreshData]);
  useAutoRefresh(refreshAll, { intervalMs: coupleSpace ? SHARED_REFRESH_MS : null });

  // Back online: catch up at once.
  const online = useConnection();
  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current) refreshAll();
    wasOnline.current = online;
  }, [online, refreshAll]);

  // `undo`, after something was moved to the trash or to the other journal: how to bring it back, and what to say then.
  const handleSaved = useCallback(
    (message, undo, undone = 'שוחזר') => {
      setDialog(null);
      refreshData();
      if (!message) return;
      const restore = () =>
        undo().then(
          () => {
            refreshData();
            showToast(undone);
          },
          (err) => showToast(err.message),
        );
      showToast(message, undo && { label: 'ביטול', run: restore });
    },
    [refreshData, showToast],
  );

  const outletContext = useMemo(
    () => ({ openDialog, refreshData, dataVersion }),
    [openDialog, refreshData, dataVersion],
  );
  const config = dialog && DIALOGS[dialog.kind];

  if (!currentSpace) {
    return <StartScreen error={spacesError} onRetry={reloadSpaces} />;
  }

  // The social identity (profile, notifications) follows the journal switch, like everything else here.
  return (
    <SocialProvider>
      <ConfirmProvider>
        {/* Phones: top bar + bottom nav. Desktops: sidebar. CSS shows the right one for the screen.
          The community's screens have links of their own at the top. */}
        <SkipLink />
        <div className="app">
          <Sidebar onAdd={() => openDialog('add')} />
          <div className="shell fade-in">
            <OfflineBar />
            <header className="phone-only">
              {/* One line, so that the page itself begins high */}
              <TopBar>{coupleSpace && <SpaceSwitch />}</TopBar>
            </header>
            {inCommunity && <CommunityNav />}
            <main ref={pageIn} {...skipTarget}>
              <ErrorBoundary resetKey={pathname}>
                <Outlet context={outletContext} />
              </ErrorBoundary>
            </main>
          </div>
        </div>

        <BottomNav onAdd={() => openDialog('add')} />

        {config && (
          <Modal title={config.title(dialog.item)} onClose={closeDialog}>
            <ErrorBoundary resetKey={dialog}>
              {config.Form ? (
                <config.Form {...{ [config.prop]: { ...config.preset, ...dialog.item } }} onDone={handleSaved} />
              ) : (
                <AddMenu onPick={(kind) => openDialog(kind)} />
              )}
            </ErrorBoundary>
          </Modal>
        )}
        <LinkedAccountNotice />
      </ConfirmProvider>
    </SocialProvider>
  );
}
