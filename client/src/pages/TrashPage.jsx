import { trashApi } from '../api/trash.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import TrashRow from '../features/trash/TrashRow.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import { TRASH_DAYS } from '../constants/limits.js';

const LISTS = [
  ['memories', 'חוויות'],
  ['events', 'אירועים'],
  ['ideas', 'רעיונות'],
  ['photos', 'תמונות שהוצאו מחוויות'],
  ['media', 'הקלטות וסרטונים שהוצאו מחוויות'],
];

/** What was deleted from this journal in the last 30 days, to restore or to delete for good. */
export default function TrashPage() {
  const { refreshData, dataVersion } = useAppLayout();
  const { currentSpace } = useSpace();
  const showToast = useToast();
  const loaded = useAsyncData(() => trashApi.list(currentSpace.id), [currentSpace.id], { version: dataVersion });
  const trash = loaded.data;

  const handleChanged = (message) => {
    refreshData();
    showToast(message);
  };

  const lists = LISTS.filter(([kind]) => trash?.[kind].length > 0);

  return (
    <div className="narrow">
      <PageHeader title="סל המחזור" backTo="/settings" />
      <LoadStatus of={loaded} title="סל המחזור לא נטען" />
      {trash && lists.length === 0 && (
        <EmptyState icon="trash" card>
          הסל ריק. מה שנמחק מחכה כאן {TRASH_DAYS} יום.
        </EmptyState>
      )}
      {lists.length > 0 && (
        <p className="muted">
          מה שנמחק מחכה כאן {TRASH_DAYS} יום. עד אז, התמונות, ההקלטות והסרטונים שבסל עדיין תופסים מקום ביומן.
        </p>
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
