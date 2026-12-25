/** How many soft lights there are (`.aurora-0` to `.aurora-3` in morning.css). */
const COUNT = 4;

/**
 * One of the soft morning lights, for something with no photo of its own: a memory, a tile, a profile's cover. The
 * same id always gets the same light, so a memory keeps its color everywhere.
 */
export function auroraOf(id = '') {
  let hash = 0;
  for (const ch of String(id)) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return `aurora aurora-${hash % COUNT}`;
}
