import { geoDistance, geoGraticule10, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';

const COLORS = {
  sea: ['#eef4fb', '#c5d8ec'],
  land: '#fffaf3',
  border: '#e2cfbf',
  grid: 'rgb(255 255 255 / .55)',
  trails: ['#c8406c', '#7153c4', '#d98324', '#17806f'],
  plane: '#2a1f27',
};
/** From this zoom a coast drawn for a whole globe is too coarse, and the finer one is fetched. */
const FINE_FROM_ZOOM = 4;

const toLand = (data) => ({
  land: feature(data, data.objects.land),
  borders: mesh(data, data.objects.countries, (a, b) => a !== b),
});
const coarse = toLand(worldData);

/** What is drawn on the globe's canvas, as `projection` sees it. `onFiner` runs once a finer world is ready to draw. */
export function createPainter(context, projection, onFiner) {
  const path = geoPath(projection, context);
  const grid = geoGraticule10();
  let fine = null;

  const fill = (shape, style) => {
    context.beginPath();
    path(shape);
    context.fillStyle = style;
    context.fill();
  };
  const line = (shape, style, width) => {
    context.beginPath();
    path(shape);
    context.strokeStyle = style;
    context.lineWidth = width;
    context.stroke();
  };

  function fetchFine() {
    fine = coarse;
    import('world-atlas/countries-50m.json').then(
      (data) => {
        fine = toLand(data.default);
        onFiner();
      },
      () => {}, // The coarse one stays
    );
  }

  function drawWorld(zoom) {
    if (zoom >= FINE_FROM_ZOOM && !fine) fetchFine();
    const [x, y] = projection.translate();
    const r = projection.scale();
    const sea = context.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    COLORS.sea.forEach((color, i) => sea.addColorStop(i, color));
    context.save();
    context.shadowColor = 'rgb(60 38 50 / .22)';
    context.shadowBlur = 28;
    context.shadowOffsetY = 12;
    fill({ type: 'Sphere' }, sea);
    context.restore();
    if (zoom < FINE_FROM_ZOOM) line(grid, COLORS.grid, 0.7);
    const { land, borders } = (zoom >= FINE_FROM_ZOOM && fine) || coarse;
    fill(land, COLORS.land);
    line(land, COLORS.border, 0.8);
    line(borders, COLORS.border, 0.6);
  }

  /** `share` (0 to 1) of the trails, oldest first, and a plane at the head of the one being drawn. */
  function drawTrails(trails, share) {
    const done = share * trails.length;
    trails.slice(0, Math.ceil(done)).forEach((trail, i) => {
      const part = Math.min(1, done - i);
      const points = part < 1 && trail.length > 2 ? trail.slice(0, Math.max(2, Math.ceil(part * trail.length))) : trail;
      context.globalAlpha = 0.72;
      line({ type: 'LineString', coordinates: points }, COLORS.trails[i % COLORS.trails.length], 1.7);
      context.globalAlpha = 1;
      if (part < 1) drawPlane(points);
    });
  }

  function drawPlane(points) {
    const [from, to] = points.slice(-2);
    if (!isFacing(projection, to)) return; // Behind the globe
    const [a, b] = [projection(from), projection(to)];
    context.save();
    context.translate(...b);
    context.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    context.fillStyle = COLORS.plane;
    context.fill(
      new Path2D('M11 0 8-1.6H3.4L-1.6-9h-2.2l2 7.4h-4.4L-8.2-4h-1.6l.9 4-.9 4h1.6l2-2.4h4.4l-2 7.4h2.2l5-7.4H8z'),
    );
    context.restore();
  }

  return { drawWorld, drawTrails };
}

/** Whether a point, [lng, lat], is on the side of the globe that shows. `margin` is how far from the edge, in radians. */
export function isFacing(projection, point, margin = 0) {
  const [lng, lat] = projection.rotate();
  return geoDistance(point, [-lng, -lat]) < Math.PI / 2 - margin;
}
