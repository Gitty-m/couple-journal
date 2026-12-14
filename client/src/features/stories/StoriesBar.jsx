import { useState } from 'react';
import { storiesApi } from '../../api/stories.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import LoadStatus from '../../components/common/LoadStatus.jsx';
import Avatar from '../social/Avatar.jsx';
import StoryViewer from './StoryViewer.jsx';

function ringOf(group) {
  if (group.isMine) return 'own';
  return group.hasUnseen ? 'unseen' : 'seen';
}

/** Ours: pressing it opens our stories, or a new one when there are none. */
function OwnBubble({ profile, hasStories, onOpen, onAdd }) {
  return (
    <div className="story-bubble">
      <button type="button" className="story-bubble-btn" onClick={() => (hasStories ? onOpen() : onAdd())}>
        <Avatar profile={profile} size="md" ring={hasStories ? 'own' : 'none'} />
        {!hasStories && (
          <span className="story-plus" aria-hidden="true">
            +
          </span>
        )}
        <span className="story-label">{profile?.kind === 'couple' ? 'הסטורי שלנו' : 'הסטורי שלי'}</span>
        <span className="sr-only">{hasStories ? 'צפייה' : 'סטורי חדש'}</span>
      </button>
      {hasStories && (
        <button type="button" className="story-add-mini" onClick={onAdd} aria-label="סטורי חדש">
          +
        </button>
      )}
    </div>
  );
}

/**
 * The row of story bubbles: ours first (tap to watch, + to add), then the profiles we follow,
 * new ones before ones already seen. `version` reloads it (e.g. after posting a story).
 */
export default function StoriesBar({ onAdd, version = 0 }) {
  const social = useSocial();
  const [openAt, setOpenAt] = useState(null);
  const [timesWatched, setTimesWatched] = useState(0);
  const loaded = useAsyncData(() => storiesApi.feed(social.spaceId), [social.spaceId], {
    version: `${version}-${timesWatched}`,
  });

  const groups = loaded.data;
  const mine = groups?.find((g) => g.profile.id === social.profile?.id);
  const others = groups?.filter((g) => g !== mine) ?? [];
  const ordered = mine ? [mine, ...others] : others;

  return (
    <div className="stories-bar" aria-label="סטוריז">
      <OwnBubble profile={social.profile} hasStories={Boolean(mine)} onOpen={() => setOpenAt(0)} onAdd={onAdd} />

      {others.map((g) => (
        <div key={g.profile.id} className="story-bubble">
          <button type="button" className="story-bubble-btn" onClick={() => setOpenAt(ordered.indexOf(g))}>
            <Avatar profile={g.profile} size="md" ring={ringOf(g)} />
            <span className="story-label">{g.profile.displayName}</span>
            <span className="sr-only">{g.hasUnseen ? 'סטורי חדש' : 'סטורי'}</span>
          </button>
        </div>
      ))}

      <LoadStatus of={loaded} title="הסטוריז לא נטענו" shape={null} compact />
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
