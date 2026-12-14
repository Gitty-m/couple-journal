import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial } from 'three';

const SIZE_PX = 44;

/** Its corners: one unit long, flying towards +z with its wings along x. */
const NOSE = [0, 0, 0.6];
const LEFT = [-0.42, 0.1, -0.4];
const RIGHT = [0.42, 0.1, -0.4];
const TAIL = [0, 0.02, -0.28];
const KEEL = [0, -0.2, -0.36];
const FACES = [
  { corners: [NOSE, LEFT, TAIL], color: '#ffffff' },
  { corners: [NOSE, TAIL, RIGHT], color: '#ffd9cf' },
  { corners: [NOSE, TAIL, KEEL], color: '#e2472c' },
];

/** A folded paper plane, the same size on the screen from near and from far. */
export function createPlane() {
  const positions = FACES.flatMap(({ corners }) => corners.flat());
  const colors = FACES.flatMap(({ color }) => {
    const shade = new Color(color).convertLinearToSRGB().toArray();
    return [...shade, ...shade, ...shade];
  });
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('color', new Float32BufferAttribute(colors, 3));
  const object = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  object.matrixAutoUpdate = false;
  object.frustumCulled = false;
  const turn = new Matrix4();

  return {
    object,
    /** On `curve`, at `t` of its way, looking ahead with its back to the sky. `pixel`: see the camera. */
    place(curve, t, view, pixel) {
      const at = curve.getPointAt(t);
      const ahead = curve.getTangentAt(t).normalize();
      const side = at.clone().normalize().cross(ahead).normalize();
      const up = ahead.clone().cross(side);
      const size = at.distanceTo(view.position) * pixel * SIZE_PX;
      object.matrix
        .copy(turn.makeBasis(side, up, ahead))
        .scale(side.setScalar(size))
        .setPosition(at);
      object.matrixWorldNeedsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      object.material.dispose();
    },
  };
}
