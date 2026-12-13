import { useState } from 'react';

const firstUnseen = (group) =>
  Math.max(
    0,
    group.stories.findIndex((s) => !s.seen),
  );

/** Which story is open, in which group. After the last story of a group comes the next group, and after the last one, `onEnd`. */
export function useStoryPosition(groups, startGroup, onEnd) {
  const [position, setPosition] = useState(() => ({ g: startGroup, i: firstUnseen(groups[startGroup]) }));

  const goNext = () => {
    const { g, i } = position;
    if (i < groups[g].stories.length - 1) setPosition({ g, i: i + 1 });
    else if (g < groups.length - 1) setPosition({ g: g + 1, i: firstUnseen(groups[g + 1]) });
    else onEnd();
  };
  const goPrev = () => {
    const { g, i } = position;
    if (i > 0) setPosition({ g, i: i - 1 });
    else if (g > 0) setPosition({ g: g - 1, i: groups[g - 1].stories.length - 1 });
  };

  return { group: groups[position.g], index: position.i, goNext, goPrev };
}
