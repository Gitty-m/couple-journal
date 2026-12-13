import { memoriesApi } from '../../api/memories.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { mapPins } from '../map/memoryPlaces.js';

/** How much is in the couple's journal (from the personal one too: these are the numbers of both). */
export default function CoupleNumbers() {
  const { dataVersion } = useAppLayout();
  const { coupleSpace } = useSpace();
  const { data: memories } = useAsyncData(() => memoriesApi.list(coupleSpace.id), [coupleSpace.id], {
    version: dataVersion,
  });
  if (!memories) return null;

  const numbers = [
    ['חוויות', memories.length],
    ['תמונות', memories.reduce((sum, memory) => sum + memory.photos.length, 0)],
    ['על המפה', mapPins(memories).length],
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
