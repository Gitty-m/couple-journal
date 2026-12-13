/** How far from a square the worst tile of a strip is (1 is a square). `side`: the length the strip fills. */
function worstRatio(areas, side) {
  const total = areas.reduce((sum, a) => sum + a, 0);
  const thickness = total / side;
  return Math.max(...areas.map((a) => Math.max(a / thickness ** 2, thickness ** 2 / a)));
}

/**
 * A treemap, as in stock market maps: splits a `width` x `height` rectangle into one tile for each weight, with areas
 * in proportion to the weights and shapes as close to squares as they can be (the "squarified" method). `weights` go
 * from the largest to the smallest. Returns { x, y, width, height } for each, in the same order.
 */
export function treemap(weights, width, height) {
  const scale = (width * height) / weights.reduce((sum, w) => sum + w, 0);
  const areas = weights.map((w) => w * scale);
  const tiles = [];
  let [x, y, w, h] = [0, 0, width, height];

  for (let from = 0; from < areas.length;) {
    // A strip along the shorter side takes tiles for as long as they get squarer.
    const side = Math.min(w, h);
    let to = from + 1;
    while (
      to < areas.length &&
      worstRatio(areas.slice(from, to + 1), side) <= worstRatio(areas.slice(from, to), side)
    ) {
      to += 1;
    }
    const strip = areas.slice(from, to);
    const thickness = strip.reduce((sum, a) => sum + a, 0) / side;
    let along = 0;
    for (const area of strip) {
      const length = area / thickness;
      tiles.push(
        w >= h
          ? { x, y: y + along, width: thickness, height: length }
          : { x: x + along, y, width: length, height: thickness },
      );
      along += length;
    }
    if (w >= h) [x, w] = [x + thickness, w - thickness];
    else [y, h] = [y + thickness, h - thickness];
    from = to;
  }
  return tiles;
}
