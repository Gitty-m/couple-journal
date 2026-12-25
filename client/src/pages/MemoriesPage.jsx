import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { useShowMore } from '../hooks/useShowMore.js';
import DraftPrompt from '../features/memories/DraftPrompt.jsx';
import MemoryCard from '../features/memories/MemoryCard.jsx';
import MemoryFilters from '../features/memories/MemoryFilters.jsx';
import { filterMemories } from '../features/memories/memoryFilters.js';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';

/** Until there are this many, building the journal from photos is what the page offers first. */
const FEW = 4;

export default function MemoriesPage() {
  const navigate = useNavigate();
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, isPrivate } = useSpace();
  const loaded = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id], { version: dataVersion });
  const memories = loaded.data;
  // The filters live in the address, so they stay on refresh and Back, and can be shared
  const [params, setParams] = useSearchParams();
  const filters = { year: params.get('year') ?? '', place: params.get('place') ?? '' };
  const shown = memories && filterMemories(memories, filters);
  const part = useShowMore(shown);
  const setFilters = (next) => {
    // Over what the address says now: a second choice right after the first may come before the page is drawn again
    const merged = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(next)) {
      if (value) merged.set(name, value);
      else merged.delete(name);
    }
    setParams(merged, { replace: true });
  };

  const surprise = () => {
    const { id } = memories[Math.floor(Math.random() * memories.length)];
    navigate(`/memories/${id}`, { state: { fromList: true } });
  };

  return (
    <>
      <PageHeader
        title={isPrivate ? 'החוויות שלי' : 'החוויות שלנו'}
        action="חוויה"
        onAction={() => openDialog('memory')}
      />
      <DraftPrompt />
      {memories?.length < FEW && (
        <Link to="/memories/import" className="row import-cta">
          <span className="badge">
            <Icon name="image-plus" size={21} />
          </span>
          <span className="body">
            <span className="title">בניית היומן מהתמונות</span>
            <span className="sub">מסדרים את התמונות שלכם לחוויות לפי תאריך ומקום</span>
          </span>
          <Icon name="chevron-left" size={18} className="chevron" />
        </Link>
      )}
      <LoadStatus of={loaded} title="החוויות לא נטענו" shape="cards" />

      {memories?.length > 1 && (
        <div className="memories-tools">
          <Link to="/search" className="btn small ghost">
            <Icon name="search" size={16} />
            חיפוש
          </Link>
          <Link
            to={filters.year ? `/memories/book?year=${filters.year}` : '/memories/book'}
            className="btn small ghost"
          >
            <Icon name="book" size={16} />
            ספר השנה
          </Link>
          <button type="button" className="btn small ghost" onClick={surprise}>
            <Icon name="shuffle" size={16} />
            הפתיעו אותי
          </button>
          {memories.length >= FEW && (
            <Link to="/memories/import" className="btn small ghost">
              <Icon name="image-plus" size={16} />
              בנייה מתמונות
            </Link>
          )}
        </div>
      )}
      {memories?.length > 1 && <MemoryFilters memories={memories} filters={filters} onChange={setFilters} />}
      {memories?.length > 0 && shown.length === 0 && (
        <EmptyState icon="search" card>
          אין חוויות שמתאימות לסינון.
          <br />
          <button type="button" className="link-btn" onClick={() => setFilters({ year: '', place: '' })}>
            להציג את כל החוויות
          </button>
        </EmptyState>
      )}
      {shown?.length > 0 && (
        <div className="timeline">
          {part.visible.map((m) => (
            <MemoryCard key={m.id} memory={m} />
          ))}
        </div>
      )}
      {part.hasMore && (
        <div ref={part.end} className="show-more">
          <button type="button" className="btn ghost" onClick={part.more}>
            עוד חוויות ({part.left})
          </button>
        </div>
      )}
      {memories?.length === 0 && (
        <EmptyState icon="image" card>
          כאן יתועדו הרגעים המשותפים שלכם.
          <br />
          הוסיפו את החוויה הראשונה!
        </EmptyState>
      )}
    </>
  );
}
