import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { storiesApi } from '../../api/stories.api.js';
import { STORY_DURATION_MS } from '../../constants/stories.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import Avatar from '../social/Avatar.jsx';
import ProfileName from '../social/ProfileName.jsx';
import StoryContent from './StoryContent.jsx';

/** A press shorter than this is a tap (next / previous); holding longer pauses. */
const TAP_MS = 250;

const firstUnseen = (group) =>
  Math.max(
    0,
    group.stories.findIndex((s) => !s.seen),
  );

/**
 * Full-screen stories, one profile's group after another. Taps move on (RTL: the left side is "next"),
 * holding pauses, arrows and Escape work on a keyboard. Each story counts as seen when it opens.
 * groups: [{ profile, stories }] as the stories bar has them.
 */
export default function StoryViewer({ groups, startGroup = 0, onClose }) {
  const social = useSocial();
  const showToast = useToast();
  const [position, setPosition] = useState(() => ({ g: startGroup, i: firstUnseen(groups[startGroup]) }));
  const [paused, setPaused] = useState(false);
  const [loadedId, setLoadedId] = useState(null);
  const pressStart = useRef(0);

  const group = groups[position.g];
  const story = group.stories[position.i];
  const ready = story.kind !== 'photo' || loadedId === story.id;

  const goNext = () => {
    const { g, i } = position;
    if (i < groups[g].stories.length - 1) setPosition({ g, i: i + 1 });
    else if (g < groups.length - 1) setPosition({ g: g + 1, i: firstUnseen(groups[g + 1]) });
    else onClose();
  };
  const goPrev = () => {
    const { g, i } = position;
    if (i > 0) setPosition({ g, i: i - 1 });
    else if (g > 0) setPosition({ g: g - 1, i: groups[g - 1].stories.length - 1 });
  };

  useEffect(() => {
    if (social && !story.isMine) storiesApi.view(social.spaceId, story.id).catch(() => {});
  }, [social, story.id, story.isMine]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') goNext();
      else if (e.key === 'ArrowRight') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const remove = async () => {
    setPaused(true);
    if (!window.confirm('למחוק את הסטורי?')) {
      setPaused(false);
      return;
    }
    await storiesApi.remove(story.spaceId, story.id);
    showToast('הסטורי נמחק');
    onClose();
  };

  const tap = (go) => () => Date.now() - pressStart.current < TAP_MS && go();

  return createPortal(
    <div className="story-viewer" role="dialog" aria-modal="true" aria-label={`הסטורי של ${group.profile.displayName}`}>
      <div className="story-backdrop" onClick={onClose} />
      <div className="story-frame">
        <div className="story-top">
          <div className="story-progress" aria-hidden="true">
            {group.stories.map((s, k) => (
              <span key={s.id} className="story-seg">
                <span
                  key={k === position.i ? `run-${s.id}` : s.id}
                  className={`story-seg-fill${k < position.i ? ' done' : k === position.i ? ' run' : ''}`}
                  style={
                    k === position.i
                      ? {
                          animationDuration: `${STORY_DURATION_MS[s.kind]}ms`,
                          animationPlayState: paused || !ready ? 'paused' : 'running',
                        }
                      : undefined
                  }
                  onAnimationEnd={k === position.i ? goNext : undefined}
                />
              </span>
            ))}
          </div>
          <div className="story-head">
            <Avatar profile={group.profile} size="sm" />
            <div className="story-who">
              <ProfileName profile={group.profile} onNavigate={onClose} />
              <span className="story-time">
                {timeAgo(story.createdAt)}
                {story.visibility === 'private' && ' · רק אנחנו'}
              </span>
            </div>
            {story.isMine && (
              <>
                <span className="story-views" title="כמה ראו (בלי לדעת מי)">
                  <Icon name="eye" size={16} /> {story.viewCount}
                </span>
                <button type="button" className="story-icon" onClick={remove} aria-label="מחיקת הסטורי">
                  <Icon name="trash" size={16} />
                </button>
              </>
            )}
            <button
              type="button"
              className="story-icon"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'המשך' : 'השהיה'}
            >
              <Icon name={paused ? 'play' : 'pause'} size={15} filled />
            </button>
            <button type="button" className="story-icon" onClick={onClose} aria-label="סגירה">
              <Icon name="x" size={17} />
            </button>
          </div>
        </div>

        <div
          className="story-stage"
          onPointerDown={() => {
            pressStart.current = Date.now();
            setPaused(true);
          }}
          onPointerUp={() => setPaused(false)}
          onPointerCancel={() => setPaused(false)}
        >
          <StoryContent key={story.id} story={story} onNavigate={onClose} onReady={() => setLoadedId(story.id)} />
          <button type="button" className="story-tap story-tap-prev" onClick={tap(goPrev)} aria-label="הסטורי הקודם" />
          <button type="button" className="story-tap story-tap-next" onClick={tap(goNext)} aria-label="הסטורי הבא" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
