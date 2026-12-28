import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { photosApi } from '../../api/photos.api.js';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import MediaMark from '../media/MediaMark.jsx';
import { memoryTiles } from './memoryTiles.js';
import { auroraOf } from '../motion/aurora.js';

/** Kept low, so that the calendar below it leads the page. A few memories don't need all of it. */
const HEIGHT = { phone: 250, wide: 280, few: 160 };
/** Two signs (a video and a recording) don't fit side by side in less. */
const NARROW_PX = 68;
const FEW = 4;
const WIDE_FROM_PX = 600;
/** A finger's width: smaller tiles can't be pressed. */
const MIN_SIDE = 46;
/** From these sizes there's room for the name on the tile, and for the date and place under it. */
const NAME_FROM = { width: 80, height: 58 };
const DETAILS_FROM = { width: 150, height: 104 };
/** A tile without a photo has no picture to tell it apart, so its name shows from a smaller size, alone. */
const SHORT_NAME_FROM = { width: 56, height: 44 };
/** A preview is 480px on its long side. A tile larger than this takes the photo itself. */
const PREVIEW_UP_TO_PX = 260;

const fits = (tile, from) => tile.width >= from.width && tile.height >= from.height;
const place = ({ x, y, width, height }) => ({ insetInlineStart: x, top: y, width, height });

function MemoryTile({ tile, tint }) {
  const { memory } = tile;
  const [cover] = memory.photos ?? [];
  const named = fits(tile, NAME_FROM);
  const shortName = !cover && !named && fits(tile, SHORT_NAME_FROM);
  const hasMedia = memory.media?.length > 0;
  // On a small tile with no photo its signs stand in the middle, in place of the mood; on a narrow one, one under the other
  const mediaInstead = hasMedia && !cover && !named && !shortName;
  const mediaClass = ['mosaic-media', mediaInstead && 'center', tile.width < NARROW_PX && 'narrow']
    .filter(Boolean)
    .join(' ');
  let nameClass = 'sr-only';
  if (named) nameClass = 'mosaic-name';
  else if (shortName) nameClass = 'mosaic-name short';
  const details = [formatDate(memory.date), memory.place].filter(Boolean).join(' · ');
  return (
    <Link
      to={`/memories/${memory.id}`}
      className={cover ? 'mosaic-tile' : `mosaic-tile plain ${tint}`}
      style={place(tile)}
      title={`${memory.title} · ${details}`}
    >
      {cover ? (
        <img
          src={photosApi.fileUrl(cover, Math.max(tile.width, tile.height) > PREVIEW_UP_TO_PX ? 'full' : 'thumb')}
          alt=""
        />
      ) : (
        !shortName &&
        !mediaInstead && (
          <span className="mosaic-mood" aria-hidden="true">
            {memory.mood || <Icon name="heart" size={22} />}
          </span>
        )
      )}
      {hasMedia && (
        <span className={mediaClass}>
          <MediaMark media={memory.media} short />
        </span>
      )}
      <span className={nameClass}>
        <b>{memory.title}</b>
        {named && fits(tile, DETAILS_FROM) && <small>{details}</small>}
      </span>
    </Link>
  );
}

function heightFor(memories, width) {
  if (memories && memories.length <= FEW) return HEIGHT.few;
  return width < WIDE_FROM_PX ? HEIGHT.phone : HEIGHT.wide;
}

/**
 * All our memories at a glance, like a map of the stock market: tiles packed into one frame, each a memory, larger
 * the more photos and words it has. Choosing one opens it. `memories` is null while loading.
 */
export default function MemoryMosaic({ memories }) {
  const [ref, width] = useElementWidth();
  const height = heightFor(memories, width);
  const { tiles, rest } = useMemo(
    () => memoryTiles(memories ?? [], { width, height, minSide: MIN_SIDE }),
    [memories, width, height],
  );

  return (
    <section ref={ref} className="mosaic" aria-label="כל החוויות" style={{ height }}>
      {tiles.map((tile) => (
        <MemoryTile key={tile.memory.id} tile={tile} tint={auroraOf(tile.memory.id)} />
      ))}
      {rest && (
        <Link
          to="/memories"
          className="mosaic-tile mosaic-rest"
          style={place(rest)}
          aria-label={`עוד ${rest.count} חוויות`}
        >
          <span aria-hidden="true" dir="ltr">
            +{rest.count}
          </span>
        </Link>
      )}
    </section>
  );
}
