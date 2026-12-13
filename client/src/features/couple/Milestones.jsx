import { Link } from 'react-router-dom';
import { formatDate } from '../../utils/dates.js';
import { milestoneLabel, milestonesFor, wayBehind } from '../../utils/milestones.js';
import Icon from '../../components/common/Icon.jsx';
import NextMilestone from './NextMilestone.jsx';

const PAST_SHOWN = 4;

/**
 * What's coming up for the couple, and the way behind them: milestones of their time together, from `start`
 * (YYYY-MM-DD, or null when it isn't set), and of their `memories`. The way waits for them, so it never rearranges.
 */
export default function Milestones({ start, memories }) {
  const past = memories ? wayBehind(start, memories, { count: PAST_SHOWN }) : [];
  return (
    <>
      {start && (
        <section>
          <h2 className="section-title">אבן הדרך הבאה</h2>
          <div className="row">
            <NextMilestone milestone={milestonesFor(start).next} />
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="section-title">הדרך שלנו</h2>
          <div className="list grouped">
            {past.map((milestone) => (
              <PastMilestone key={`${milestone.kind}-${milestone.value}`} milestone={milestone} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** One of the time together is only a row; one of the memories opens its memory. */
function PastMilestone({ milestone }) {
  const { date, memory } = milestone;
  const content = (
    <>
      <span className="badge" aria-hidden="true">
        <Icon name={memory ? 'image' : 'heart'} size={18} />
      </span>
      <span className="body">
        <span className="title">{milestoneLabel(milestone)}</span>
        <span className="sub">
          {formatDate(date)}
          {memory && ` · ${memory.title}`}
        </span>
      </span>
    </>
  );
  if (!memory) return <div className="row">{content}</div>;
  return (
    <Link to={`/memories/${memory.id}`} className="row">
      {content}
      <Icon name="chevron-left" size={18} className="chevron" />
    </Link>
  );
}
