import Icon from './Icon.jsx';

// Clicking an arrow fast shouldn't reach what's under it (double-tapping a photo likes it).
const stop = (e) => e.stopPropagation();

function Arrow({ dir, active, onClick }) {
  return (
    <button
      type="button"
      className={`slide-arrow slide-arrow-${dir}${active ? '' : ' at-end'}`}
      aria-label={dir === 'next' ? 'התמונה הבאה' : 'התמונה הקודמת'}
      aria-hidden={!active || undefined}
      tabIndex={active ? undefined : -1}
      onClick={active ? onClick : undefined}
      onDoubleClick={stop}
    >
      <Icon name={dir === 'next' ? 'chevron-left' : 'chevron-right'} size={20} />
    </button>
  );
}

/**
 * "Previous" and "next" buttons over a row of slides (useSlides); in RTL the next one is on the left.
 * At either end its arrow fades out but stays in place, so a quick second click doesn't land on the photo.
 */
export default function SlideArrows({ index, count, goTo }) {
  return (
    <>
      <Arrow dir="prev" active={index > 0} onClick={() => goTo(index - 1)} />
      <Arrow dir="next" active={index < count - 1} onClick={() => goTo(index + 1)} />
    </>
  );
}
