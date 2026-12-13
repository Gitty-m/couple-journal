import { trashApi } from '../api/trash.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import TrashRow from '../features/trash/TrashRow.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

const LISTS = [
  ['memories', 'חוויות'],
  ['events', 'אירועים'],
];

/** What was deleted from this journal in the last 30 days, to restore or to delete for good. */
export default function TrashPage() {
  const { refreshData, dataVersion } = useAppLayout();
  const { currentSpace } = useSpace();
  const showToast = useToast();
  const { data: trash, error } = useAsyncData(() => trashApi.list(currentSpace.id), [currentSpace.id], {
    version: dataVersion,
  });

  const handleChanged = (message) => {
    refreshData();
    showToast(message);
  };

  const lists = LISTS.filter(([kind]) => trash?.[kind].length > 0);

  return (
    <div className="narrow">
      <PageHeader title="סל המחזור" backTo="/settings" />
      <ErrorMessage error={error} />
      {trash && lists.length === 0 && (
        <EmptyState icon="trash" card>
          הסל ריק. מה שנמחק מחכה כאן 30 יום.
        </EmptyState>
      )}
      {lists.length > 0 && (
        <p className="muted">מה שנמחק מחכה כאן 30 יום. עד אז, התמונות שבסל עדיין תופסות מקום ביומן.</p>
      )}
      {lists.map(([kind, title]) => (
        <section key={kind}>
          <h2 className="section-title">{title}</h2>
          <div className="list grouped">
            {trash[kind].map((item) => (
              <TrashRow key={item.id} kind={kind} item={item} onChanged={handleChanged} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
