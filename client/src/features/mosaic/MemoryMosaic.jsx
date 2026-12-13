import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { photosApi } from '../../api/photos.api.js';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import { memoryTiles } from './memoryTiles.js';

/** Kept low, so that the calendar below it leads the page. A few memories don't need all of it. */
const HEIGHT = { phone: 250, wide: 280, few: 160 };
const FEW = 4;
const WIDE_FROM_PX = 600;
/** A finger's width: smaller tiles can't be pressed. */
const MIN_SIDE = 46;
/** From these sizes there's room for the name on the tile, and for the date and place under it. */
const NAME_FROM = { width: 80, height: 58 };
const DETAILS_FROM = { width: 150, height: 104 };
/** A preview is 480px on its long side. A tile larger than this takes the photo itself. */
const PREVIEW_UP_TO_PX = 260;
const TINTS = ['g-rose', 'g-amber', 'g-violet', 'g-mint', 'g-sky'];

const fits = (tile, from) => tile.width >= from.width && tile.height >= from.height;
const place = ({ x, y, width, height }) => ({ insetInlineStart: x, top: y, width, height });

function MemoryTile({ tile, tint }) {
  const { memory } = tile;
  const [cover] = memory.photos ?? [];
  const named = fits(tile, NAME_FROM);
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
        <span className="mosaic-mood" aria-hidden="true">
          {memory.mood || <Icon name="heart" size={22} />}
        </span>
      )}
      <span className={named ? 'mosaic-name' : 'sr-only'}>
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

  if (memories?.length === 0) {
    return (
      <Link to="/memories/import" className="row mosaic-empty">
        <span className="badge g-rose">
          <Icon name="image-plus" size={21} />
        </span>
        <span className="body">
          <span className="title">כאן יופיעו כל החוויות שלכם</span>
          <span className="sub">אפשר להתחיל מהתמונות שכבר יש לכם</span>
        </span>
        <Icon name="chevron-left" size={18} className="chevron" />
      </Link>
    );
  }

  return (
    <section ref={ref} className="mosaic" aria-label="כל החוויות" style={{ height }}>
      {tiles.map((tile, i) => (
        <MemoryTile key={tile.memory.id} tile={tile} tint={TINTS[i % TINTS.length]} />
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
