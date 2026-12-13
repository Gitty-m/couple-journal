import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { storiesApi } from '../../api/stories.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useDialog } from '../../hooks/useDialog.js';
import StoryContent from './StoryContent.jsx';
import StoryHead from './StoryHead.jsx';
import StoryProgress from './StoryProgress.jsx';
import { useStoryPosition } from './useStoryPosition.js';

/** A press shorter than this is a tap (next / previous); holding longer pauses. */
const TAP_MS = 250;

/**
 * Full-screen stories, one profile's group after another. Taps move on (RTL: the left side is "next"),
 * holding pauses, arrows and Escape work on a keyboard. Each story counts as seen when it opens.
 * groups: [{ profile, stories }] as the stories bar has them.
 */
export default function StoryViewer({ groups, startGroup = 0, onClose }) {
  const social = useSocial();
  const [paused, setPaused] = useState(false);
  const [loadedId, setLoadedId] = useState(null);
  const pressStart = useRef(0);

  const { group, index, goNext, goPrev } = useStoryPosition(groups, startGroup, onClose);
  const story = group.stories[index];
  const ready = story.kind !== 'photo' || loadedId === story.id;

  useEffect(() => {
    if (social && !story.isMine) storiesApi.view(social.spaceId, story.id).catch(() => {});
  }, [social, story.id, story.isMine]);

  const dialog = useDialog(onClose, {
    onKeyDown: (e) => {
      if (e.key === 'ArrowLeft') goNext();
      else if (e.key === 'ArrowRight') goPrev();
      else if (e.key === ' ' && !e.target.closest('button')) {
        e.preventDefault(); // On a button, space presses it
        setPaused((p) => !p);
      }
    },
  });

  // A click without a press (detail 0) comes from the keyboard.
  const tap = (go) => (e) => (e.detail === 0 || Date.now() - pressStart.current < TAP_MS) && go();

  return createPortal(
    <dialog ref={dialog} className="story-viewer" aria-label={`הסטורי של ${group.profile.displayName}`}>
      <div className="story-backdrop" onClick={onClose} />
      <div className="story-frame">
        <div className="story-top">
          <StoryProgress stories={group.stories} index={index} running={!paused && ready} onEnd={goNext} />
          <StoryHead profile={group.profile} story={story} paused={paused} setPaused={setPaused} onClose={onClose} />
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
    </dialog>,
    document.body,
  );
}
