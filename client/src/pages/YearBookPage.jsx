import { useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import { photosApi } from '../api/photos.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { formatDate } from '../utils/dates.js';
import { yearsOf } from '../features/memories/memoryFilters.js';
import { yearBookOf } from '../features/memories/yearBook.js';
import MediaMark from '../features/media/MediaMark.jsx';
import { auroraOf } from '../features/motion/aurora.js';
import EmptyState from '../components/common/EmptyState.jsx';
import Icon from '../components/common/Icon.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

/** On paper each memory shows this many photos at most; the rest stay in the journal. */
const PHOTOS = 3;

const monthName = (year, month) =>
  new Intl.DateTimeFormat('he-IL', { month: 'long' }).format(new Date(Number(year), Number(month) - 1, 15));

/**
 * One memory as a page of the album. Its photos set the layout: one photo large, two side by side, three as one large and
 * two beside it; without a photo, the words stand on the memory's own light. Every other one of the year (`turned`) has its
 * photos on the other side, so the pages have a rhythm.
 */
function BookMemory({ memory, turned }) {
  const photos = (memory.photos ?? []).slice(0, PHOTOS);
  const layout = photos.length ? `n${photos.length}` : `words ${auroraOf(memory.id)}`;
  return (
    <article className={`book-memory ${layout}${turned ? ' turn' : ''}`}>
      {photos.length > 0 && (
        <div className={`book-photos n${photos.length}`}>
          {photos.map((photo, i) => (
            <img key={photo.id} src={photosApi.fileUrl(photo, i === 0 ? 'full' : 'thumb')} alt="" loading="lazy" />
          ))}
        </div>
      )}
      <div className="book-words">
        <p className="book-date">
          {formatDate(memory.date)}
          {memory.place && ` · ${memory.place}`}
          {memory.mood && <span aria-hidden="true"> {memory.mood}</span>}
          <MediaMark media={memory.media} />
        </p>
        <h2>{memory.title}</h2>
        {memory.text && <p className="book-text">{memory.text}</p>}
      </div>
    </article>
  );
}

const isTall = ({ width, height }) => height > width;

/** The cover: with photos on top and the words under them, `beside` one tall photo, or on the year's own light with none. */
function coverClass(photos, year) {
  if (!photos.length) return `book-cover ${auroraOf(year)}`;
  return photos.length === 1 && isTall(photos[0]) ? 'book-cover with-photos beside' : 'book-cover with-photos';
}

/**
 * "ספר השנה": one year of the journal as a book to print or keep as a PDF (the browser's own print does both): a cover
 * with what the year came to, then each memory, oldest first, with up to three photos.
 */
/** Before printing, load every photo of the book (the screen loads them only as they come near) so paper misses none. */
async function printBook() {
  const photos = [...document.querySelectorAll('.year-book img')];
  for (const img of photos) img.loading = 'eager';
  await Promise.all(photos.map((img) => (img.complete ? null : img.decode().catch(() => null))));
  window.print();
}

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
            <button type="button" className="btn small" onClick={printBook} disabled={!book?.count}>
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
          <section className={coverClass(book.coverPhotos, year)}>
            {book.coverPhotos.length > 0 && (
              <div
                className={`book-cover-photos n${book.coverPhotos.length}${book.coverPhotos.every(isTall) ? ' tall' : ''}`}
                aria-hidden="true"
              >
                {book.coverPhotos.map((photo) => (
                  <img key={photo.id} src={photosApi.fileUrl(photo, 'full')} alt="" />
                ))}
              </div>
            )}
            <div className={book.coverPhotos.length ? `book-cover-words ${auroraOf(year)}` : 'book-cover-words'}>
              <p className="book-kicker">{isPrivate ? 'היומן שלי' : 'היומן שלנו'}</p>
              <h1 className="book-year">{year}</h1>
              {names.length > 0 && <p className="book-names">{names.join(' ♥ ')}</p>}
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
            </div>
          </section>
          {book.chapters.map((chapter) => (
            <section key={chapter.month} className="book-chapter" aria-label={monthName(year, chapter.month)}>
              <p className="book-month" aria-hidden="true">
                {monthName(year, chapter.month)}
              </p>
              {chapter.memories.map((memory) => (
                <BookMemory key={memory.id} memory={memory} turned={book.turned.has(memory.id)} />
              ))}
            </section>
          ))}
          <p className="book-end">
            {names.length > 0 ? `${names.join(' ו')}, ` : ''}
            {year}
          </p>
        </>
      )}
      {book && book.count === 0 && <EmptyState card>אין חוויות מ־{year}.</EmptyState>}
    </div>
  );
}
