import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Tabs from '../components/common/Tabs.jsx';
import ActivityRow from '../features/activity/ActivityRow.jsx';
import ViewsSetting from '../features/activity/ViewsSetting.jsx';
import { useActivity } from '../features/activity/useActivity.js';

const LISTS = [
  { value: 'viewed', label: 'צפיתי', icon: 'eye', empty: 'חוויות שפתחת יופיעו כאן.' },
  { value: 'liked', label: 'אהבתי', icon: 'heart', empty: 'חוויות שסימנת בלב יופיעו כאן.' },
  {
    value: 'shared',
    label: 'שיתפתי',
    icon: 'send',
    empty: 'חוויות שהעברת ליומן הזוגי, או ששיתפת בקישור או בקהילה, יופיעו כאן.',
  },
  { value: 'saved', label: 'שמרתי', icon: 'bookmark', empty: 'הסימנייה שעל כל חוויה שומרת אותה לכאן.' },
];
const VIEWS_ARE_OFF = 'הצפיות לא נשמרות. אפשר להפעיל את זה למעלה.';

/** "הפעילות שלי": the memories the user viewed, liked, shared and saved, across their journals and the community. */
export default function ActivityPage() {
  const { user } = useAuth();
  const { currentSpace } = useSpace();
  const { dataVersion } = useAppLayout();
  const [params, setParams] = useSearchParams();
  const list = LISTS.find(({ value }) => value === params.get('list')) ?? LISTS[0];
  const { loaded, more } = useActivity(list.value, currentSpace.id, dataVersion);
  const items = loaded.data?.items;
  const isViews = list.value === 'viewed';

  return (
    <div className="narrow">
      <PageHeader title="הפעילות שלי" backTo="/more" />
      <p className="muted activity-private">רק לעיניך: אף אחד אחר לא רואה את הרשימות האלה.</p>
      <Tabs
        options={LISTS}
        value={list.value}
        label="איזו רשימה"
        className="activity-tabs"
        onChange={(value) => setParams({ list: value }, { replace: true })}
      />
      {isViews && <ViewsSetting canClear={items?.length > 0} onCleared={loaded.reload} />}

      <LoadStatus of={loaded} title="הרשימה לא נטענה" />
      {items?.length === 0 && (
        <EmptyState icon={list.icon} card>
          {isViews && !user.keepViews ? VIEWS_ARE_OFF : list.empty}
        </EmptyState>
      )}
      {items?.length > 0 && (
        <div className="list grouped">
          {items.map((item) => (
            <ActivityRow key={item.id} item={item} withBookmark={list.value === 'saved'} />
          ))}
        </div>
      )}

      <ErrorMessage error={more.error} />
      {loaded.data?.nextBefore && (
        <button type="button" className="btn ghost block" disabled={more.pending} onClick={() => more.run()}>
          {more.pending ? 'טוען...' : 'עוד חוויות'}
        </button>
      )}
    </div>
  );
}
