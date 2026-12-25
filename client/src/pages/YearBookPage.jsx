import { useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import { photosApi } from '../api/photos.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { formatDate } from '../utils/dates.js';
import { yearsOf } from '../features/memories/memoryFilters.js';
import { yearBookOf } from '../features/memories/yearBook.js';
import EmptyState from '../components/common/EmptyState.jsx';
import Icon from '../components/common/Icon.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

/** On paper each memory shows this many photos at most; the rest stay in the journal. */
const PHOTOS = 3;

function BookMemory({ memory }) {
  const photos = (memory.photos ?? []).slice(0, PHOTOS);
  return (
    <article className="book-memory">
      <p className="book-date">
        {formatDate(memory.date)}
        {memory.place && ` · ${memory.place}`}
      </p>
      <h2>
        {memory.title} {memory.mood && <span aria-hidden="true">{memory.mood}</span>}
      </h2>
      {photos.length > 0 && (
        <div className={`book-photos n${photos.length}`}>
          {photos.map((photo) => (
            <img key={photo.id} src={photosApi.fileUrl(photo, 'thumb')} alt="" />
          ))}
        </div>
      )}
      {memory.text && <p className="book-text">{memory.text}</p>}
    </article>
  );
}

/**
 * "ספר השנה": one year of the journal as a book to print or keep as a PDF (the browser's own print does both): a cover
 * with what the year came to, then each memory, oldest first, with up to three photos.
 */
export default function YearBookPage() {
  const { currentSpace, isPrivate, coupleSpace } = useSpace();
  const loaded = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id]);
  const [params, setParams] = useSearchParams();
  const pickId = useId();
  const memories = loaded.data;
  const years = memories ? yearsOf(memories) : [];
  // A year from the address that isn't one of theirs (or isn't a year) opens the newest instead
  const asked = params.get('year');
  const year = years.includes(asked) ? asked : years[0];
  const book = memories && year ? yearBookOf(memories, year) : null;
  const names = isPrivate || !coupleSpace ? [] : coupleSpace.members.map((m) => m.name).filter(Boolean);

  return (
    <div className="year-book">
      <div className="no-print">
        <PageHeader title="ספר השנה" backTo="/memories" />
        <LoadStatus of={loaded} title="החוויות לא נטענו" shape="cards" />
        {years.length > 0 && (
          <div className="book-tools">
            <label htmlFor={pickId}>שנה</label>
            <select id={pickId} value={year} onChange={(e) => setParams({ year: e.target.value }, { replace: true })}>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            <button type="button" className="btn small" onClick={() => window.print()} disabled={!book?.count}>
              <Icon name="download" size={16} />
              הדפסה או שמירה כ־PDF
            </button>
          </div>
        )}
        {memories?.length === 0 && (
          <EmptyState icon="book" card>
            ספר השנה נבנה מהחוויות ביומן. <Link to="/memories">להוספת חוויה</Link>
          </EmptyState>
        )}
      </div>

      {book?.count > 0 && (
        <>
          <section className="book-cover">
            <p className="book-kicker">{isPrivate ? 'היומן שלי' : 'היומן שלנו'}</p>
            <h1 className="book-year">{year}</h1>
            {names.length > 0 && <p className="book-names">{names.join(' ו')}</p>}
            <dl className="book-numbers">
              {[
                [book.count, 'חוויה', 'חוויות'],
                [book.photos, 'תמונה', 'תמונות'],
                [book.places, 'מקום', 'מקומות'],
                [book.months, 'חודש עם זיכרון', 'חודשים עם זיכרון'],
              ].map(([count, one, many]) => (
                <div key={many}>
                  <dt>{count === 1 ? one : many}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </section>
          {book.memories.map((memory) => (
            <BookMemory key={memory.id} memory={memory} />
          ))}
        </>
      )}
      {book && book.count === 0 && <EmptyState card>אין חוויות מ־{year}.</EmptyState>}
    </div>
  );
}
