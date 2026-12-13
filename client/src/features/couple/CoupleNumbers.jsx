import { journeyOf } from '../places/journey.js';

/** How much is in the couple's journal. */
export default function CoupleNumbers({ memories }) {
  const numbers = [
    ['חוויות', memories.length],
    ['תמונות', memories.reduce((sum, memory) => sum + memory.photos.length, 0)],
    ['מקומות', journeyOf(memories).places.length],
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
