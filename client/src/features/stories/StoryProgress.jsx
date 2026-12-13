import { STORY_DURATION_MS } from '../../constants/stories.js';

/** A bar for each story of the group: full for those watched, filling for the one on screen. `onEnd`: its time is over. */
export default function StoryProgress({ stories, index, running, onEnd }) {
  return (
    <div className="story-progress" aria-hidden="true">
      {stories.map((story, i) => (
        <span key={story.id} className="story-seg">
          {i === index ? (
            <span
              key={`run-${story.id}`}
              className="story-seg-fill run"
              style={{
                animationDuration: `${STORY_DURATION_MS[story.kind]}ms`,
                animationPlayState: running ? 'running' : 'paused',
              }}
              onAnimationEnd={onEnd}
            />
          ) : (
            <span key={story.id} className={i < index ? 'story-seg-fill done' : 'story-seg-fill'} />
          )}
        </span>
      ))}
    </div>
  );
}
