import { Mesh, NoColorSpace, ShaderMaterial, SphereGeometry, TextureLoader, Vector4 } from 'three';
import { smoothstep } from './earthMath.js';
import clouds from './earth/clouds.webp';
import day4k from './earth/day-4k.webp';
import day8k from './earth/day-8k.webp';
import europe from './earth/europe.webp';
import levant from './earth/levant.webp';
import lights from './earth/lights.webp';

/** Finer pictures of where the couple is likely to be, fetched when it comes close. `box`: west, south, east, north. */
const CLOSE_UPS = [
  { name: 'Europe', url: europe, box: [-12, 30, 52, 62] },
  { name: 'Levant', url: levant, box: [28, 26, 40, 38] },
];
const CLOSE_UP_FROM_ZOOM = 1.8;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vGround;
  void main() {
    vUv = uv;
    vGround = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uDay, uLights, uClouds, uEurope, uLevant;
  uniform vec4 uEuropeBox, uLevantBox;
  uniform float uEuropeOn, uLevantOn, uReady, uNear, uTime;
  uniform vec3 uSun;
  varying vec2 vUv;
  varying vec3 vGround;

  // A finer picture over the whole one, fading at its edges
  vec3 closeUp(vec3 under, sampler2D picture, vec4 box, float on) {
    vec2 p = (vUv - box.xy) / (box.zw - box.xy);
    vec3 fine = texture2D(picture, clamp(p, 0.0, 1.0)).rgb;
    vec2 edge = smoothstep(0.0, 0.08, p) * smoothstep(0.0, 0.08, 1.0 - p);
    return mix(under, fine, edge.x * edge.y * on);
  }

  void main() {
    vec3 up = normalize(vGround);
    vec3 look = normalize(cameraPosition - vGround);
    float sun = dot(up, uSun);
    float facing = max(dot(up, look), 0.0);

    vec3 ground = texture2D(uDay, vUv).rgb;
    ground = closeUp(ground, uEurope, uEuropeBox, uEuropeOn);
    ground = closeUp(ground, uLevant, uLevantBox, uLevantOn);
    float water = smoothstep(0.02, 0.16, ground.b - ground.r);
    // The satellite's picture is dark: lift it, and bring back its colors
    ground = pow(ground, vec3(0.74)) * 1.08;
    ground = mix(vec3(dot(ground, vec3(0.3, 0.59, 0.11))), ground, 1.22);

    // Close to the ground it's always light enough to see where you are
    float day = mix(smoothstep(-0.14, 0.28, sun), 1.0, uNear * 0.85);
    float light = mix(0.5 + 0.62 * max(sun, 0.0), 1.0, uNear);

    vec2 drift = vec2(uTime * 0.0006, 0.0);
    float cloud = texture2D(uClouds, vUv + drift).r * (1.0 - uNear);
    float shadow = texture2D(uClouds, vUv + drift + vec2(0.0022, -0.0014)).r * (1.0 - uNear);

    vec3 sunlit = ground * light * (1.0 - shadow * 0.38);
    float glint = pow(max(dot(reflect(-uSun, up), look), 0.0), 38.0);
    sunlit += vec3(1.0, 0.88, 0.7) * glint * water * 0.55 * (1.0 - cloud);
    sunlit = mix(sunlit, vec3(1.0, 0.99, 0.97) * light, cloud * 0.9);

    vec3 moonlit = ground * vec3(0.24, 0.34, 0.46);
    moonlit = mix(moonlit, vec3(0.27, 0.36, 0.44), cloud * 0.5);
    float city = texture2D(uLights, vUv).r * (1.0 - cloud * 0.6);
    moonlit += vec3(1.0, 0.74, 0.4) * pow(city, 1.1) * 2.3;

    vec3 color = mix(moonlit, sunlit, day);
    // Sunset along the line between day and night
    float dusk = (sun - 0.02) * 9.0;
    color += vec3(0.95, 0.34, 0.14) * exp(-dusk * dusk) * 0.2 * (1.0 - uNear);
    // The air, thicker towards the edge
    vec3 air = mix(vec3(0.1, 0.22, 0.34), vec3(0.42, 0.72, 1.0), day);
    float edge = 1.0 - facing;
    color = mix(color, air, pow(edge, 3.2) * 0.8);

    vec3 waiting = vec3(0.05, 0.17, 0.2) + air * pow(edge, 3.0);
    gl_FragColor = vec4(mix(waiting, color, uReady), 1.0);
  }
`;

/** A box in degrees, as the corners of the world's picture (0 to 1). */
const toUv = ([west, south, east, north]) =>
  new Vector4((west + 180) / 360, (south + 90) / 180, (east + 180) / 360, (north + 90) / 180);

/**
 * The Earth as satellites see it: day and night where they are now, the lights of the cities, and clouds. `sun` is the
 * direction the light comes from, and `onLoad` runs whenever there is more to draw. `fine`: the screen can show 8K.
 */
export function createEarth({ sun, fine, sharpness, onLoad }) {
  const loader = new TextureLoader();
  const uniforms = {
    uSun: { value: sun },
    uReady: { value: 0 },
    uNear: { value: 0 },
    uTime: { value: 0 },
    uDay: { value: null },
    uLights: { value: null },
    uClouds: { value: null },
  };
  for (const { name, box } of CLOSE_UPS) {
    uniforms[`u${name}`] = { value: null };
    uniforms[`u${name}Box`] = { value: toUv(box) };
    uniforms[`u${name}On`] = { value: 0 };
  }
  const geometry = new SphereGeometry(1, 256, 128);
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  let disposed = false;
  let dayFrom = null;
  let askedCloseUps = false;

  /** A picture that doesn't arrive leaves the globe without it. */
  async function load(name, url) {
    const texture = await loader.loadAsync(url).catch(() => null);
    if (!texture || disposed) return texture?.dispose();
    texture.colorSpace = NoColorSpace;
    texture.anisotropy = sharpness;
    uniforms[name].value?.dispose();
    uniforms[name].value = texture;
    if (uniforms[`${name}On`]) uniforms[`${name}On`].value = 1;
    onLoad();
  }

  load('uLights', lights);
  load('uClouds', clouds);
  // The light picture first, so there's an Earth to look at soon
  load('uDay', day4k).then(() => fine && !disposed && load('uDay', day8k));

  return {
    object: new Mesh(geometry, material),
    update(now, zoom) {
      if (uniforms.uDay.value) dayFrom ??= now;
      uniforms.uReady.value = dayFrom === null ? 0 : smoothstep(0, 700, now - dayFrom + 1);
      uniforms.uNear.value = smoothstep(Math.log(2.2), Math.log(7), Math.log(zoom));
      uniforms.uTime.value = now / 1000;
      if (zoom < CLOSE_UP_FROM_ZOOM || askedCloseUps) return;
      askedCloseUps = true;
      for (const { name, url } of CLOSE_UPS) load(`u${name}`, url);
    },
    /** Still appearing: there is more to draw. */
    isFading: () => dayFrom !== null && uniforms.uReady.value < 1,
    dispose() {
      disposed = true;
      geometry.dispose();
      material.dispose();
      for (const { value } of Object.values(uniforms)) if (value?.isTexture) value.dispose();
    },
  };
}
