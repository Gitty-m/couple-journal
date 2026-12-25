import { getEventType, toneOf } from '../../constants/eventTypes.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate, formatWeekdayDate, isHourPassed, spanLabel, upcomingLabel } from '../../utils/dates.js';
import { formatHebrewDay } from '../../utils/hebrewDate.js';
import Icon from '../../components/common/Icon.jsx';
import DateTile from './DateTile.jsx';
import { occurrenceSuffix } from './occurrenceSuffix.js';

const REPEATS = { weekly: 'כל שבוע', monthly: 'כל חודש' };

/** The day it's on, or the days it goes on for. A past one also says its year. */
const daysOf = (event, past) => {
  if (event.endDate) return spanLabel(event.date, event.endDate, { year: past });
  return past ? formatDate(event.date) : formatWeekdayDate(event.next);
};

/** An upcoming event (as `withNext` gives it) or a past one (`past`). */
export default function EventRow({ event, past = false, onClick }) {
  const type = getEventType(event.type);
  const label = useSpace().itemLabel(event);
  const parts = [
    daysOf(event, past),
    event.time,
    !past && event.yearly && event.calendar === 'hebrew' && formatHebrewDay(event.next),
    !past && !event.yearly && REPEATS[event.repeat],
  ];
  const when = parts.filter(Boolean).join(' · ') + (past ? '' : occurrenceSuffix(event, event.next));
  return (
    <button type="button" className={`row event-row ${toneOf(event.type)}`} onClick={onClick}>
      <DateTile date={past ? event.date : event.next} type={event.type} />
      <span className="body">
        <span className="title">{event.title}</span>
        <span className="sub">
          <Icon name={type.icon} size={14} />
          <span className="sub-text">
            {when}
            {label && ` · ${label}`}
          </span>
        </span>
      </span>
      {!past && (
        <span className={event.daysLeft <= 1 && !isHourPassed(event) ? 'days-pill soon' : 'days-pill'}>
          {upcomingLabel(event)}
        </span>
      )}
    </button>
  );
}
