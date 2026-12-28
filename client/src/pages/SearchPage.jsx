import { useSearchParams } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { ideasApi } from '../api/ideas.api.js';
import { memoriesApi } from '../api/memories.api.js';
import { IDEA_CATEGORIES } from '../constants/ideas.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { useShowMore } from '../hooks/useShowMore.js';
import { pastEvents, upcomingEvents } from '../utils/dates.js';
import { matches, queryWords } from '../utils/search.js';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { countLabel } from '../utils/text.js';
import LoadStatus from '../components/common/LoadStatus.jsx';
import EventRow from '../features/events/EventRow.jsx';
import IdeaRow from '../features/ideas/IdeaRow.jsx';
import MemoryCard from '../features/memories/MemoryCard.jsx';

/** Everything in this journal that can be searched: it is all in the browser already, so the search is instant. */
function useJournal(spaceId, version) {
  return useAsyncData(
    async () => {
      const [memories, events, ideas] = await Promise.all([
        memoriesApi.list(spaceId),
        eventsApi.list(spaceId),
        ideasApi.list(spaceId),
      ]);
      return { memories, events, ideas };
    },
    [spaceId],
    { version },
  );
}

/** Search across the journal's memories, events and ideas. The words are kept in the address (`?q=`). */
export default function SearchPage() {
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, itemLabel } = useSpace();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const loaded = useJournal(currentSpace.id, dataVersion);
  const journal = loaded.data;

  const words = queryWords(query);
  const found = journal && {
    memories: journal.memories.filter((m) => matches(words, m.title, m.text, m.place)),
    events: journal.events.filter((e) => matches(words, e.title, e.notes)),
    ideas: journal.ideas.filter((i) => matches(words, i.text)),
  };
  const memories = useShowMore(found?.memories);
  const upcoming = found ? upcomingEvents(found.events) : [];
  const past = found ? pastEvents(found.events) : [];
  const total = found ? found.memories.length + found.events.length + found.ideas.length : 0;

  return (
    <div className="narrow">
      <PageHeader title="חיפוש" />
      <form role="search" className="search-form" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="journal-search" className="sr-only">
          חיפוש ביומן
        </label>
        <input
          id="journal-search"
          className="search-input"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="מה מחפשים? למשל: אילת, יום הולדת"
          autoFocus
          value={query}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
        />
      </form>
      <LoadStatus of={loaded} title="היומן לא נטען לחיפוש" />
      {found && words.length > 0 && (
        <p className="muted" role="status">
          {total === 0 ? `לא נמצא שום דבר עם "${query}"` : `נמצאו: ${countLabel(total, 'תוצאה אחת', 'תוצאות')}`}
        </p>
      )}
      {found && words.length === 0 && (
        <EmptyState icon="search" card>
          מחפשים בחוויות, באירועים וברעיונות של היומן הזה.
        </EmptyState>
      )}

      {found?.memories.length > 0 && (
        <section>
          <h2 className="section-title">חוויות</h2>
          <div className="timeline">
            {memories.visible.map((m) => (
              <MemoryCard key={m.id} memory={m} />
            ))}
          </div>
          {memories.hasMore && (
            <div className="show-more">
              <button type="button" className="btn ghost" onClick={memories.more}>
                עוד חוויות ({memories.left})
              </button>
            </div>
          )}
        </section>
      )}
      {found?.events.length > 0 && (
        <section>
          <h2 className="section-title">אירועים</h2>
          <div className="list grouped">
            {upcoming.map((e) => (
              <EventRow key={e.id} event={e} onClick={() => openDialog('event', e)} />
            ))}
            {past.map((e) => (
              <EventRow key={e.id} event={e} past onClick={() => openDialog('event', e)} />
            ))}
          </div>
        </section>
      )}
      {found?.ideas.length > 0 && (
        <section>
          <h2 className="section-title">רעיונות</h2>
          <div className="list grouped">
            {found.ideas.map((i) => (
              <IdeaRow
                key={i.id}
                text={i.text}
                label={[IDEA_CATEGORIES[i.category]?.title, itemLabel(i)].filter(Boolean).join(' · ')}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
