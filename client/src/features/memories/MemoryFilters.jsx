import { useId } from 'react';
import { placesOf, yearsOf } from './memoryFilters.js';

/** Choosing a year and a place on the memories page. A choice that has one option isn't offered. */
export default function MemoryFilters({ memories, filters, onChange }) {
  const id = useId();
  // A choice from the address that no memory has any more is still shown as chosen
  const withChosen = (list, chosen) => (chosen && !list.includes(chosen) ? [chosen, ...list] : list);
  const years = withChosen(yearsOf(memories), filters.year);
  const places = withChosen(placesOf(memories), filters.place);
  const isFiltered = Boolean(filters.year || filters.place);
  if (years.length < 2 && places.length < 2 && !isFiltered) return null;

  return (
    <div className="memory-filters" role="group" aria-label="סינון החוויות">
      {(years.length > 1 || filters.year) && (
        <div className="memory-filter">
          <label htmlFor={`${id}-year`}>שנה</label>
          <select id={`${id}-year`} value={filters.year} onChange={(e) => onChange({ year: e.target.value })}>
            <option value="">כל השנים</option>
            {years.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </div>
      )}
      {(places.length > 1 || filters.place) && (
        <div className="memory-filter">
          <label htmlFor={`${id}-place`}>מקום</label>
          <select id={`${id}-place`} value={filters.place} onChange={(e) => onChange({ place: e.target.value })}>
            <option value="">כל המקומות</option>
            {places.map((place) => (
              <option key={place}>{place}</option>
            ))}
          </select>
        </div>
      )}
      {isFiltered && (
        <button type="button" className="btn small ghost" onClick={() => onChange({ year: '', place: '' })}>
          ניקוי הסינון
        </button>
      )}
    </div>
  );
}
