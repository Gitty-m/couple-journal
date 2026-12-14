import { geoInterpolate } from 'd3-geo';
import { CatmullRomCurve3, Color, Float32BufferAttribute, Group, Mesh, ShaderMaterial, TubeGeometry } from 'three';
import { smoothstep, toVector } from './earthMath.js';
import { trailOf } from './journey.js';
import { createPlane } from './globePlane.js';

const INKS = ['#ff5c3d', '#ffc861', '#ffe9df', '#6fd6cf', '#ff9d88'];
/** The newest ones; more than these would hide the Earth. */
const MAX_LOOPS = 36;
const TUBE = { segments: 200, radius: 0.001, sides: 6 };
/** Ways around the world rise to different heights, like the petals of a flower. */
const LOOP_HEIGHTS = [0.08, 0.2, 0.13, 0.29, 0.17, 0.24, 0.1];
/** Once all the trails are drawn, the plane takes another one every so often. */
const RIDE_MS = 9000;

const vertexShader = /* glsl */ `
  attribute vec3 aAhead;
  uniform float uPixel;
  varying float vAlong, vNear;
  varying vec3 vNormal, vToEye;
  void main() {
    vAlong = uv.x;
    // The tube's width is in pixels, from near and from far
    vec3 middle = position - normal * ${TUBE.radius.toFixed(4)};
    vec3 side = middle + normal * distance(cameraPosition, middle) * uPixel * 3.2;
    // What is behind the Earth is fainter
    vNear = smoothstep(-0.5, 0.65, dot(normalize(middle), normalize(cameraPosition)));
    vNormal = normal;
    // From across the tube, so it's as bright when it flies away from us
    vToEye = cameraPosition - middle;
    vToEye -= aAhead * dot(vToEye, aAhead);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(side, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 uInk;
  uniform float uDrawn, uOpacity, uTime, uPhase;
  varying float vAlong, vNear;
  varying vec3 vNormal, vToEye;
  void main() {
    if (vAlong > uDrawn) discard;
    float facing = abs(dot(normalize(vNormal), normalize(vToEye)));
    float core = smoothstep(0.8, 0.93, facing);
    float halo = pow(facing, 3.0) * 0.28;
    // Light that keeps running along it, and a bright head while it's drawn
    float run = exp(-fract(uTime * 0.07 + uPhase - vAlong) * 16.0);
    float head = uDrawn < 1.0 ? exp(-(uDrawn - vAlong) * 30.0) : 0.0;
    float shine = max(run, head);
    vec3 color = mix(uInk, vec3(1.0, 0.97, 0.93), core * shine * 0.8);
    gl_FragColor = vec4(color, (core * (0.6 + shine * 0.4) + halo * (0.6 + shine * 2.0)) * uOpacity * mix(0.22, 1.0, vNear));
  }
`;

/** A curve over the ground through [lng, lat] points, as high as `lift(share of the way)`. */
function curveOver(points, lift) {
  const last = points.length - 1;
  return new CatmullRomCurve3(points.map(([lng, lat], i) => toVector({ lng, lat }, 1.0006 + lift(i / last))));
}

/** Straight from one place to the other, higher the further they are. */
function straightOver({ from, to }) {
  const between = geoInterpolate([from.lng, from.lat], [to.lng, to.lat]);
  const points = Array.from({ length: 33 }, (_, i) => between(i / 32));
  const way = toVector(from).angleTo(toVector(to));
  return curveOver(points, (t) => Math.sin(Math.PI * t) * Math.min(0.3, way * 0.24));
}

/** Both ways of a hop: `straight`, and `around` the world when it's a near one (trailOf). */
function waysOf(hop, i) {
  const trail = trailOf(hop, i);
  const height = LOOP_HEIGHTS[i % LOOP_HEIGHTS.length];
  const isNear = trail.length > 2;
  return {
    straight: straightOver(hop),
    around: isNear ? curveOver(trail, (t) => Math.sin(Math.PI * t) ** 0.7 * height) : null,
  };
}

/** A tube along the curve. `aAhead`: where each of its corners is heading. */
function tubeAlong(curve) {
  const geometry = new TubeGeometry(curve, TUBE.segments, TUBE.radius, TUBE.sides);
  const ahead = geometry.tangents.flatMap((tangent) => Array(TUBE.sides + 1).fill(tangent.toArray()));
  return geometry.setAttribute('aAhead', new Float32BufferAttribute(ahead.flat(), 3));
}

function createTube(curve, i) {
  const uniforms = {
    uInk: { value: new Color(INKS[i % INKS.length]).convertLinearToSRGB() },
    uPixel: { value: 0 },
    uDrawn: { value: 1 },
    uOpacity: { value: 1 },
    uTime: { value: 0 },
    uPhase: { value: (i * 0.618) % 1 },
  };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false });
  return new Mesh(tubeAlong(curve), material);
}

/**
 * The couple's ways. Near hops go all around the world, so even weekends nearby plough the globe; from close they give
 * way to the straight ones. A paper plane flies at the head of the trail being drawn, and then along others.
 */
export function createTrails(hops) {
  const ways = hops.map(waysOf);
  const firstLoop = ways.length - MAX_LOOPS;
  const tubes = ways.flatMap(({ straight, around }, index) => {
    const near = { mesh: createTube(straight, index), index, isLoop: false, always: !around };
    const hasLoop = around && index >= firstLoop;
    return hasLoop ? [near, { mesh: createTube(around, index), index, isLoop: true }] : [near];
  });
  const plane = createPlane();
  plane.object.visible = ways.length > 0;
  /** The hop the plane flies on a tour: { index, start, ms }. */
  let riding = null;

  const ridden = (now) => smoothstep(0, riding.ms, now - riding.start);

  function movePlane(now, drawn, view, pixel) {
    if (riding) return plane.place(ways[riding.index].straight, ridden(now), view, pixel);
    const turn = drawn < 1 ? drawn * ways.length : now / RIDE_MS;
    const way = ways[Math.floor(turn) % ways.length];
    plane.place(way.around ?? way.straight, turn % 1, view, pixel);
  }

  return {
    object: new Group().add(...tubes.map((t) => t.mesh), plane.object),
    /** `drawn`: how much of all the trails shows, from 0 to 1, oldest first. */
    update(now, { drawn, zoom, view, pixel }) {
      if (!ways.length) return;
      const close = smoothstep(Math.log(2), Math.log(5), Math.log(zoom));
      for (const { mesh, index, isLoop, always } of tubes) {
        const { uniforms } = mesh.material;
        const isLater = riding && index > riding.index; // A tour shows only where we've been
        const opacity = isLoop ? 0.95 * (1 - close) : Math.max(close, always ? 1 : 0);
        uniforms.uOpacity.value = isLater ? 0 : opacity;
        const isRidden = riding?.index === index; // It's drawn behind the plane
        uniforms.uDrawn.value = isRidden ? ridden(now) : Math.max(0, Math.min(1, drawn * ways.length - index));
        uniforms.uPixel.value = pixel;
        uniforms.uTime.value = now / 1000;
        mesh.visible = uniforms.uOpacity.value > 0.01 && uniforms.uDrawn.value > 0;
      }
      movePlane(now, drawn, view, pixel);
    },
    /** The plane flies hop number `index`, in `ms`. */
    ride(index, ms) {
      riding = { index, start: performance.now(), ms };
    },
    stopRide() {
      riding = null;
    },
    dispose() {
      plane.dispose();
      for (const { mesh } of tubes) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
