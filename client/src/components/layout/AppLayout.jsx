import { useCallback, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAutoRefresh } from '../../hooks/useAutoRefresh.js';
import LoadingScreen from '../common/LoadingScreen.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import Modal from '../common/Modal.jsx';
import TopBar from './TopBar.jsx';
import BottomNav from './BottomNav.jsx';
import Sidebar from './Sidebar.jsx';
import AddMenu from './AddMenu.jsx';
import EventForm from '../../features/events/EventForm.jsx';
import MemoryForm from '../../features/memories/MemoryForm.jsx';
import IdeaForm from '../../features/ideas/IdeaForm.jsx';
import SpaceSwitch from '../../features/spaces/SpaceSwitch.jsx';

/** How often a paired user's journal checks for the partner's changes while open. */
const SHARED_REFRESH_MS = 20_000;

/** Which dialog each `kind` opens, its title, and the form inside it. */
const DIALOGS = {
  add: { title: () => 'מה מוסיפים?' },
  event: { title: (item) => (item?.id ? 'עריכת אירוע' : 'אירוע חדש'), Form: EventForm, prop: 'event' },
  date: { title: () => 'דייט חדש', Form: EventForm, prop: 'event', preset: { type: 'date', yearly: false } },
  memory: { title: (item) => (item?.id ? 'עריכת חוויה' : 'חוויה חדשה'), Form: MemoryForm, prop: 'memory' },
  idea: { title: () => 'רעיון חדש', Form: IdeaForm, prop: 'idea' },
};

export default function AppLayout() {
  const showToast = useToast();
  const { currentSpace, coupleSpace, error: spacesError, reloadSpaces } = useSpace();
  const [dialog, setDialog] = useState(null); // { kind, item }
  const [dataVersion, setDataVersion] = useState(0);

  const openDialog = useCallback((kind, item) => setDialog({ kind, item }), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  const refreshData = useCallback(() => setDataVersion((v) => v + 1), []);

  // Pick up the partner's changes (and pairing changes) when returning to the tab, and periodically once
  // paired: both journals show shared items (the personal one lists them too), so both need refreshing.
  useAutoRefresh(
    () => {
      reloadSpaces();
      refreshData();
    },
    { intervalMs: coupleSpace ? SHARED_REFRESH_MS : null },
  );

  const handleSaved = useCallback(
    (message) => {
      setDialog(null);
      refreshData();
      if (message) showToast(message);
    },
    [refreshData, showToast],
  );

  const outletContext = useMemo(
    () => ({ openDialog, refreshData, dataVersion }),
    [openDialog, refreshData, dataVersion],
  );
  const config = dialog && DIALOGS[dialog.kind];

  if (!currentSpace) {
    return spacesError ? (
      <div className="shell">
        <ErrorMessage error={spacesError} />
        <button type="button" className="btn" onClick={reloadSpaces}>
          נסו שוב
        </button>
      </div>
    ) : (
      <LoadingScreen />
    );
  }

  return (
    <>
      {/* Phones: top bar + bottom nav. Desktops: sidebar. CSS shows the right one for the screen. */}
      <div className="app">
        <Sidebar onAdd={() => openDialog('add')} />
        <div className="shell fade-in">
          <div className="phone-only">
            <TopBar />
            <SpaceSwitch />
          </div>
          <main>
            <Outlet context={outletContext} />
          </main>
        </div>
      </div>

      <BottomNav onAdd={() => openDialog('add')} />

      {config && (
        <Modal title={config.title(dialog.item)} onClose={closeDialog}>
          {config.Form ? (
            <config.Form {...{ [config.prop]: { ...config.preset, ...dialog.item } }} onDone={handleSaved} />
          ) : (
            <AddMenu onPick={(kind) => openDialog(kind)} />
          )}
        </Modal>
      )}
    </>
  );
}
