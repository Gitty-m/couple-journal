import { formatDate } from '../../utils/dates.js';
import { countLabel } from '../../utils/text.js';
import FormField from '../../components/common/FormField.jsx';
import PhotoThumbs from './PhotoThumbs.jsx';
import { LIMITS } from '../../constants/limits.js';

const SHORT_DATE = { day: 'numeric', month: 'short', year: 'numeric' };

function dateRange({ date, endDate }) {
  if (!endDate || endDate === date) return formatDate(date);
  return `${formatDate(date, SHORT_DATE)} – ${formatDate(endDate, SHORT_DATE)}`;
}

/** One suggested moment in the import review: include it or not, and fix its title and text. */
export default function MomentDraft({ moment, onChange }) {
  return (
    <div className={`card moment-draft${moment.include ? '' : ' excluded'}`}>
      <label className="check">
        <input type="checkbox" checked={moment.include} onChange={(e) => onChange({ include: e.target.checked })} />
        <span>
          {moment.mood} {dateRange(moment)}
          {moment.place && ` · ${moment.place}`}
          {` · ${countLabel(moment.photoIds.length, 'תמונה אחת', 'תמונות')}`}
          {moment.showsCouple === false && ' · בלי אתכם'}
        </span>
      </label>
      <PhotoThumbs photos={moment.photos} max={6} zoomable caption={moment.title} />
      {moment.include && (
        <>
          <FormField
            label="מה עשיתם?"
            required
            maxLength={120}
            value={moment.title}
            onChange={(e) => onChange({ title: e.target.value })}
          />
          <FormField
            label="כמה מילים לזכור"
            as="textarea"
            rows={2}
            maxLength={LIMITS.memoryText}
            value={moment.text}
            onChange={(e) => onChange({ text: e.target.value })}
          />
        </>
      )}
    </div>
  );
}
