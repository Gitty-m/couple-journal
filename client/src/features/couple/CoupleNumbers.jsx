import { placesOf } from '../memories/memoryFilters.js';
import { journeyOf, placeOf } from '../places/journey.js';

/** Places, as the places page has them: where the photos were taken, and the places written in memories without one. */
const placesCount = (memories) =>
  journeyOf(memories).places.length + placesOf(memories.filter((memory) => !placeOf(memory))).length;

/** How much is in the couple's journal. */
export default function CoupleNumbers({ memories }) {
  const numbers = [
    ['חוויות', memories.length],
    ['תמונות', memories.reduce((sum, memory) => sum + memory.photos.length, 0)],
    ['מקומות', placesCount(memories)],
  ];
  return (
    <section>
      <h2 className="section-title">במספרים</h2>
      <dl className="couple-numbers">
        {numbers.map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{count.toLocaleString('he-IL')}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
