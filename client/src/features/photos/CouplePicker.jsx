import { countLabel } from '../../utils/text.js';

/** The faces found in the import; tapping chooses who the couple is (the moments follow who's chosen). */
export default function CouplePicker({ people, couple, onChange }) {
  const toggle = (id) => onChange(couple.includes(id) ? couple.filter((c) => c !== id) : [...couple, id]);

  return (
    <div className="couple-picker">
      {people.map((person) => {
        const chosen = couple.includes(person.id);
        return (
          <button
            key={person.id}
            type="button"
            className={`face${chosen ? ' on' : ''}`}
            aria-pressed={chosen}
            onClick={() => toggle(person.id)}
          >
            <img src={person.avatar} alt="" />
            <span>{countLabel(person.photoIds.size, 'תמונה אחת', 'תמונות')}</span>
          </button>
        );
      })}
    </div>
  );
}
