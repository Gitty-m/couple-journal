import { useState } from 'react';
import { Link } from 'react-router-dom';
import { newsApi } from '../../api/news.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import Settling from '../home/Settling.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { eventDays, timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import { hueOf } from '../../components/common/hues.js';

const ICON = { memory: 'image', event: 'calendar', idea: 'lightbulb', comment: 'message' };
const whatOf = (item) =>
  ({ memory: 'חוויה', event: 'אירוע', idea: 'רעיון', comment: `תגובה על ״${item.memoryTitle}״` })[item.kind];
/** A few at first, so the calendar stays near the top; the rest on a press. */
const FIRST = 3;
const linkOf = (item) =>
  ({ memory: `/memories/${item.id}`, event: '/events', idea: '/ideas', comment: `/memories/${item.memoryId}` })[
    item.kind
  ];

/**
 * On the couple journal's home: what the partner added since I last looked, until I say I saw it. Nothing when there's
 * nothing new, in a personal journal, or before the first look (which starts the count).
 */
export default function PartnerNews() {
  const [all, setAll] = useState(false);
  const { currentSpace, isPrivate } = useSpace();
  const { dataVersion } = useAppLayout();
  const loaded = useAsyncData(
    () => (isPrivate ? Promise.resolve(null) : newsApi.get(currentSpace.id)),
    [currentSpace.id, isPrivate],
    { version: dataVersion },
  );
  const news = loaded.data;
  const seen = useSubmit(async () => {
    // Until the newest that is shown here: what came since then is still news
    await newsApi.seen(currentSpace.id, news.items[0].at);
    const fresh = await newsApi.get(currentSpace.id);
    loaded.setData(() => fresh);
  });
  if (!news?.count) return <Settling of={loaded} />;

  const who = news.partnerName || 'בן/בת הזוג';
  return (
    <section className="card partner-news" aria-labelledby="partner-news-title">
      <div className="partner-news-head">
        <span className="partner-news-who" aria-hidden="true">
          <Icon name="sparkles" size={20} />
        </span>
        <h2 id="partner-news-title">
          חדש מ{who}
          <span className="partner-news-count" aria-hidden="true">
            {news.count}
          </span>
        </h2>
        <button type="button" className="btn small ghost" disabled={seen.pending} onClick={() => seen.run()}>
          <Icon name="check" size={15} />
          ראיתי
        </button>
      </div>
      <ul className="partner-news-list">
        {(all ? news.items : news.items.slice(0, FIRST)).map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <Link to={linkOf(item)} className="partner-news-item">
              <span className={`badge bubble ${hueOf(ICON[item.kind])}`} aria-hidden="true">
                <Icon name={ICON[item.kind]} size={18} />
              </span>
              <span className="body">
                <span className="title">{item.title}</span>
                <span className="sub">
                  {whatOf(item)}
                  {item.kind === 'event' && ` ל־${eventDays(item)}`} · {item.kind === 'event' && 'נוסף '}
                  {timeAgo(item.at)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!all && news.items.length > FIRST ? (
        <button type="button" className="btn small ghost partner-news-more" onClick={() => setAll(true)}>
          עוד {news.count - FIRST}
        </button>
      ) : (
        news.count > news.items.length && <p className="muted">ועוד {news.count - news.items.length}</p>
      )}
    </section>
  );
}
