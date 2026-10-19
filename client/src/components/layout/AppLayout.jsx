import { useCallback, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../common/Modal.jsx';
import TopBar from './TopBar.jsx';
import BottomNav from './BottomNav.jsx';
import AddMenu from './AddMenu.jsx';
import EventForm from '../../features/events/EventForm.jsx';
import MemoryForm from '../../features/memories/MemoryForm.jsx';
import IdeaForm from '../../features/ideas/IdeaForm.jsx';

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
  const [dialog, setDialog] = useState(null); // { kind, item }
  const [dataVersion, setDataVersion] = useState(0);

  const openDialog = useCallback((kind, item) => setDialog({ kind, item }), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  const refreshData = useCallback(() => setDataVersion((v) => v + 1), []);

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

  return (
    <>
      <div className="shell fade-in">
        <TopBar />
        <main>
          <Outlet context={outletContext} />
        </main>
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
