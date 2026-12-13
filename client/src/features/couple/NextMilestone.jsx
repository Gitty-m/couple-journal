import { formatWeekdayDate, relativeDayLabel } from '../../utils/dates.js';
import { milestoneLabel } from '../../utils/milestones.js';
import Icon from '../../components/common/Icon.jsx';

/** A milestone ahead, as the content of a row: what, when, and how long until then. */
export default function NextMilestone({ milestone }) {
  const { date, daysLeft } = milestone;
  return (
    <>
      <span className="badge g-rose" aria-hidden="true">
        <Icon name="sparkles" size={21} />
      </span>
      <span className="body">
        <span className="title">{milestoneLabel(milestone)}</span>
        <span className="sub">{formatWeekdayDate(date)}</span>
      </span>
      <span className={daysLeft <= 1 ? 'days-pill soon' : 'days-pill'}>{relativeDayLabel(daysLeft)}</span>
    </>
  );
}
