import { BufferGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from 'three';

const STARS = 1600;
/** How high the air glows over the edge, for the whole globe and from close. */
const AIR = { far: 0.055, close: 0.02 };

const skyVertex = /* glsl */ `
  uniform mat4 uFromScreen;
  varying vec3 vFar;
  void main() {
    vec4 far = uFromScreen * vec4(position.xy, 1.0, 1.0);
    vFar = far.xyz / far.w;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;
const skyFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform float uAir;
  varying vec3 vFar;
  void main() {
    vec3 look = normalize(vFar - cameraPosition);
    // How near this line of sight passes to the Earth
    vec3 nearest = cameraPosition + look * max(-dot(cameraPosition, look), 0.0);
    float height = max(length(nearest) - 1.0, 0.0) / uAir;
    float sun = dot(normalize(nearest), uSun);
    vec3 air = mix(vec3(1.0, 0.42, 0.2), vec3(0.36, 0.66, 1.0), smoothstep(-0.12, 0.3, sun));
    float glow = (exp(-height * 2.2) * 0.75 + exp(-height * 0.5) * 0.2) * smoothstep(-0.42, 0.35, sun);
    glow += exp(-height * 2.6) * 0.1;
    vec3 space = mix(vec3(0.016, 0.07, 0.086), vec3(0.03, 0.115, 0.135), exp(-height * 0.06));
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0;
    gl_FragColor = vec4(space + air * glow + grain, 1.0);
  }
`;
const starVertex = /* glsl */ `
  attribute float aSize;
  uniform float uRatio;
  varying float vBright;
  void main() {
    vBright = aSize;
    gl_PointSize = (1.0 + aSize * 1.9) * uRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const starFragment = /* glsl */ `
  varying float vBright;
  void main() {
    float spot = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(1.0, 0.94, 0.9, spot * (0.25 + vBright * 0.65));
  }
`;

function scatterStars() {
  const positions = [];
  const sizes = [];
  for (let i = 0; i < STARS; i++) {
    const height = Math.random() * 2 - 1;
    const turn = Math.random() * 2 * Math.PI;
    const width = Math.sqrt(1 - height ** 2);
    positions.push(50 * width * Math.cos(turn), 50 * height, 50 * width * Math.sin(turn));
    sizes.push(Math.random() ** 6); // Most are faint
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
}

/** Space behind the globe: the stars, and the air glowing around the Earth's edge where the sun (`sun`) reaches it. */
export function createSky(sun) {
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { uSun: { value: sun }, uAir: { value: AIR.far }, uFromScreen: { value: null } },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const stars = new Points(
    scatterStars(),
    new ShaderMaterial({
      uniforms: { uRatio: { value: 1 } },
      vertexShader: starVertex,
      fragmentShader: starFragment,
      transparent: true,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  stars.renderOrder = -1;

  return {
    object: new Group().add(sky, stars),
    update(view, zoom, pixelRatio) {
      sky.material.uniforms.uFromScreen.value = view.matrixWorld.clone().multiply(view.projectionMatrixInverse);
      sky.material.uniforms.uAir.value = Math.max(AIR.close, AIR.far / Math.sqrt(Math.max(1, zoom)));
      stars.material.uniforms.uRatio.value = pixelRatio;
    },
    dispose() {
      for (const { geometry, material } of [sky, stars]) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
