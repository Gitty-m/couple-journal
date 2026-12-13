import { useState } from 'react';
import { storiesApi } from '../../api/stories.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import Avatar from '../social/Avatar.jsx';
import StoryViewer from './StoryViewer.jsx';

/**
 * The row of story bubbles: ours first (tap to watch, + to add), then the profiles we follow,
 * new ones before ones already seen. `version` reloads it (e.g. after posting a story).
 */
export default function StoriesBar({ onAdd, version = 0 }) {
  const social = useSocial();
  const [openAt, setOpenAt] = useState(null);
  const [timesWatched, setTimesWatched] = useState(0);
  const { data: groups } = useAsyncData(() => storiesApi.feed(social.spaceId), [social.spaceId], {
    version: `${version}-${timesWatched}`,
  });

  const mine = groups?.find((g) => g.profile.id === social.profile?.id);
  const others = groups?.filter((g) => g !== mine) ?? [];
  const ordered = mine ? [mine, ...others] : others;
  const ownLabel = social.profile?.kind === 'couple' ? 'הסטורי שלנו' : 'הסטורי שלי';

  return (
    <div className="stories-bar" aria-label="סטוריז">
      <div className="story-bubble">
        <button
          type="button"
          className="story-bubble-btn"
          onClick={() => (mine ? setOpenAt(0) : onAdd())}
          aria-label={mine ? `צפייה ב${ownLabel}` : 'סטורי חדש'}
        >
          <Avatar profile={social.profile} size="md" ring={mine ? 'own' : 'none'} />
          {!mine && (
            <span className="story-plus" aria-hidden="true">
              +
            </span>
          )}
        </button>
        {mine && (
          <button type="button" className="story-add-mini" onClick={onAdd} aria-label="סטורי חדש">
            +
          </button>
        )}
        <span className="story-label">{ownLabel}</span>
      </div>

      {others.map((g) => (
        <div key={g.profile.id} className="story-bubble">
          <button
            type="button"
            className="story-bubble-btn"
            onClick={() => setOpenAt(ordered.indexOf(g))}
            aria-label={`הסטורי של ${g.profile.displayName}${g.hasUnseen ? ' (חדש)' : ''}`}
          >
            <Avatar profile={g.profile} size="md" ring={g.isMine ? 'own' : g.hasUnseen ? 'unseen' : 'seen'} />
          </button>
          <span className="story-label">{g.profile.displayName}</span>
        </div>
      ))}

      {groups && others.length === 0 && !mine && (
        <p className="stories-hint muted">כאן יופיעו הסטוריז של מי שאתם עוקבים אחריו, ל־24 שעות.</p>
      )}

      {openAt !== null && (
        <StoryViewer
          groups={ordered}
          startGroup={openAt}
          onClose={() => {
            setOpenAt(null);
            setTimesWatched((n) => n + 1); // What was watched is no longer new
          }}
        />
      )}
    </div>
  );
}
