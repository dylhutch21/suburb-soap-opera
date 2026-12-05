// Reusable sock prop: one continuous knitted tube bent at the heel, with a ribbed cuff, a tapered closed toe and
// darker heel and toe patches, flattened like a real sock.
//   sock({ color, accent, flat, radius })  returns a Group. Local axes: the cuff opening is at the origin, the leg runs
//   down -y, the heel bends and the foot runs along +z. The flattening is along x (the sock's profile is the y-z plane).
//   Hanging from fingers: use as is. Lying flat: rotate so local x points up (see driveway.js sockPhone).
import * as THREE from "three";

const PATH = [[0, 0, 0], [0, -0.07, 0], [0, -0.125, 0.004], [0, -0.155, 0.035], [0, -0.163, 0.09], [0, -0.16, 0.16]];
const SEG = 64, RAD = 28;

export function sock({ color = "#7b7e86", accent = "#54575e", flat = 0.45, radius = 0.045 } = {}) {
  const curve = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, SEG, radius, RAD, false);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(color), acc = new THREE.Color(accent), rib = new THREE.Color(color).multiplyScalar(0.82);
  const v = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG; curve.getPointAt(u, p);
    let s = 1;
    if (u > 0.86) s = Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.14) ** 2)) * 0.9 + 0.02; // rounded, closed toe
    else if (u > 0.55) s = 0.94;                                                         // foot slightly slimmer
    s *= 1 + 0.025 * Math.sin(u * 47 + 1.3);                                              // loose knit wrinkles
    const f = u < 0.55 ? flat : flat * 0.85;
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j; v.fromBufferAttribute(pos, k).sub(p);
      const ribbed = u < 0.17, ribOn = ribbed && j % 2 === 0;
      const r = s * (ribbed ? (ribOn ? 1.06 : 0.98) * 1.04 : 1);
      v.multiplyScalar(r); v.x *= f; v.add(p); pos.setXYZ(k, v.x, v.y, v.z);
      const heel = u > 0.4 && u < 0.6, toe = u > 0.82;
      const c = heel || toe ? acc : ribOn ? rib : base;
      col.set([c.r, c.g, c.b], k * 3);
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
  return g;
}
