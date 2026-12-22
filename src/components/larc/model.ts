import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createPull } from "./pull";

type Point = (u: number) => T.Vector3;
const V = T.Vector3;
const { sin, cos, PI, sqrt } = Math;

// The patterns are drafted in centimetres. The front panel faces +Z.
export function createArc(onLoaded: () => void) {
  const bag = new T.Group();
  bag.name = "L'Arc • Urban Taupe";
  const finish = (color: number, roughness = 0.54, metalness = 0) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      side: T.DoubleSide,
    });
  // A tile covers 12 cm on the main panels. The normal, dye and roughness maps share
  // the same irregular cell pattern so raised areas catch more light.
  const manager = new T.LoadingManager(onLoaded);
  const loader = new T.TextureLoader(manager);
  function tile(name: string) {
    const map = loader.load("/models/l-arc/" + name + ".webp");
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  // Greige semi-aniline calf, matched to the product photography.
  const leather = new T.MeshPhysicalMaterial({
    color: 0xcdc8be,
    roughness: 0.5,
    side: T.DoubleSide,
    map: tile("dye"),
    roughnessMap: tile("rough"),
    normalMap: tile("normal"),
    normalScale: new T.Vector2(0.62, 0.62),
    clearcoat: 0.2,
    clearcoatRoughness: 0.36,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new T.Color(0xf4efe6),
    vertexColors: true,
  });
  leather.map!.colorSpace = T.SRGBColorSpace;
  const trim = leather.clone();
  trim.color.setHex(0xd0cbc1);
  trim.roughness = 0.56;
  trim.normalScale.setScalar(0.5);
  const pouch = leather.clone();
  pouch.normalScale.setScalar(0.56);
  pouch.roughness = 0.54;
  const ink = finish(0x392f29, 0.39),
    thread = finish(0x887968, 0.72),
    nickel = finish(0xe4ded2, 0.21, 0.96);
  ink.roughnessMap = leather.roughnessMap;
  ink.roughness = 0.56;
  ink.normalMap = leather.normalMap;
  ink.normalScale.setScalar(0.19);
  thread.roughnessMap = leather.roughnessMap;
  thread.normalMap = leather.normalMap;
  thread.normalScale.setScalar(0.36);
  const bell = (x: number) => Math.exp(-x * x);
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function add(geometry: T.BufferGeometry, m: T.Material) {
    if (m.vertexColors && !geometry.hasAttribute("color")) {
      const count = geometry.attributes.position.count;
      geometry.setAttribute(
        "color",
        new T.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3),
      );
    }
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m)!.push(geometry);
  }
  function patch(
    m: T.Material,
    n: number,
    k: number,
    point: (u: number, v: number) => T.Vector3,
    shade?: (u: number, v: number, p: T.Vector3) => number,
  ) {
    const g = new T.PlaneGeometry(1, 1, n, k);
    // Approximate arc lengths maintain a consistent grain on small and large panels.
    const length = (path: Point) => {
      let total = 0;
      for (let i = 0; i < 24; i++)
        total += path(i / 24).distanceTo(path((i + 1) / 24));
      return total;
    };
    const width = length((t) => point(t, 0.5)),
      height = length((t) => point(0.5, t));
    // A tighter grain on the narrow cut pieces and a distinct section of hide on the pouch.
    const span = m === trim ? 8.6 : m === pouch ? 10.4 : 12;
    const colors = [];
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= n; i++) {
        const p = point(i / n, j / k);
        g.attributes.position.setXYZ(j * (n + 1) + i, p.x, p.y, p.z);
        const intensity = shade?.(i / n, j / k, p) ?? 1;
        colors.push(intensity, intensity, intensity);
        const uv = g.attributes.uv;
        if (m === leather && shade) {
          const x = p.x / span,
            y = p.y / span;
          uv.setXY(
            j * (n + 1) + i,
            x + 0.024 * sin(4 * y + 2 * x),
            y + 0.031 * sin(3 * x + y) + (p.z < 0 ? 0.41 : 0),
          );
        } else
          uv.setXY(
            j * (n + 1) + i,
            ((i / n) * width) / span,
            ((j / k) * height) / span,
          );
      }
    if (m.vertexColors)
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    add(g, m);
  }
  function cord(m: T.Material, path: Point, r = 0.065, segments = 64) {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: segments + 1 }, (_, i) => path(i / segments)),
    );
    add(new T.TubeGeometry(curve, segments, r, 7, false), m);
  }
  function stitches(path: Point, count: number) {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: count + 1 }, (_, i) => path(i / count)),
    );
    for (let i = 0; i < count; i++) {
      const a = curve.getPointAt(i / count),
        b = curve.getPointAt((i + 0.61) / count);
      const g = new T.CylinderGeometry(
        0.026,
        0.026,
        a.distanceTo(b),
        4,
        1,
        true,
      );
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new V(0, 1, 0),
          b.clone().sub(a).normalize(),
        ),
      );
      g.translate(...a.lerp(b, 0.5).toArray());
      add(g, thread);
    }
  }
  function box(
    m: T.Material,
    p: T.Vector3,
    w: number,
    h: number,
    d: number,
    angle = 0,
    r = 0.08,
  ) {
    add(
      new RoundedBoxGeometry(w, h, d, 2, r)
        .rotateZ(angle)
        .translate(...p.toArray()),
      m,
    );
  }
  // Convex faces with a nearly flat base, pinched ends and a tapered gusset.
  function panel(u: number, v: number, side = 1) {
    const a = PI * (u - 0.5),
      s = sin(a),
      c = Math.max(0, cos(a));
    const bottom = 13.8 * (1 - c ** 0.96) ** 1.15;
    const top = 12.95 + 5.85 * s * s - 1.15 * s ** 16;
    const x = s * (12.93 - 0.42 * v ** 4);
    const y = bottom + (top - bottom) * v;
    // Tension at the two strap anchors produces shallow diagonal creases.
    const d = top - y;
    const tension = bell((Math.abs(s) - 0.83) / 0.24);
    const ridge = d - 1.85 - 0.32 * sin(9 * s + side) - 0.11 * cos(21 * s);
    const fold =
      tension *
      (0.135 * bell(ridge / 0.62) -
        0.09 * bell((ridge - 0.73) / 0.5) +
        0.045 * sin(4.5 * d + 15 * s + side) * bell((d - 2.2) / 2));
    const hem = y - bottom;
    const grainWave =
      0.031 * sin(1.23 * x + 0.8 * y + side) * sin(0.7 * y) +
      0.044 * cos(0.6 * x - 0.5 * y);
    const relief =
      (1 - Math.exp(-6 * c)) *
      (1 - Math.exp(-3 * d)) *
      (1 - Math.exp(-4 * hem)) *
      (fold +
        grainWave +
        0.12 * bell((d - 1.92) / 0.74) -
        0.105 * bell((d - 1) / 0.36) +
        0.07 * sin(2.1 * x + side) * bell((hem - 0.55) / 0.48));
    const z =
      relief +
      2.77 -
      1.05 * (y / 18) ** 2 +
      0.89 * (c * sin(PI * v)) ** 0.55 +
      0.06 * sin(10 * v + s) * c * sin(PI * v);
    return new V(x, y, z * side);
  }
  const zip = (u: number, v: number) =>
    panel(u, 1, -1)
      .lerp(panel(u, 1), v)
      .add(new V(0, 0.2 * sin(PI * v), 0));
  patch(trim, 100, 28, zip, (_, v) => 1 - 0.52 * bell((v - 0.5) / 0.096));
  // Body queries for the simulated pull: the rim heights at a given u.
  const rimTop = (u: number) => {
    const s = sin(PI * (u - 0.5));
    return 12.95 + 5.85 * s * s - 1.15 * s ** 16;
  };
  const rimBottom = (u: number) =>
    13.8 * (1 - Math.max(0, cos(PI * (u - 0.5))) ** 0.96) ** 1.15;
  // Invert panel() for the front face: (x, y) -> (u, v).
  function locate(x: number, y: number) {
    let v = 0.85,
      u = 0.5,
      lo = 0,
      hi = 0;
    for (let i = 0; i < 3; i++) {
      const s = Math.max(-0.999, Math.min(0.999, x / (12.93 - 0.42 * v ** 4)));
      u = 0.5 + Math.asin(s) / PI;
      lo = rimBottom(u);
      hi = rimTop(u);
      v = Math.max(0, Math.min(1, (y - lo) / (hi - lo)));
    }
    return { u, v, hi };
  }
  function collide(p: T.Vector3, r: number) {
    if (Math.abs(p.x) > 13.2 || p.y < 0 || p.y > 20 || Math.abs(p.z) > 4.6)
      return false;
    const { u, v, hi } = locate(p.x, p.y);
    if (p.y <= hi) {
      const front = panel(u, v).z;
      if (p.z > front + r || p.z < -front) return false;
      const forward = front + r - p.z;
      const lift = hi + 0.36 + r - p.y;
      if (lift < forward) p.y += lift;
      else p.z += forward;
      return true;
    }
    // Over the top: the zipper tape and teeth form a low crown.
    const edge = panel(u, 1).z;
    if (Math.abs(p.z) > edge + r) return false;
    const crown = hi + 0.2 * sin((PI * (p.z + edge)) / (2 * edge)) + 0.2;
    if (p.y > crown + r) return false;
    const up = crown + r - p.y,
      forward = edge + r - p.z;
    if (up < forward) p.y += up;
    else p.z += forward;
    return true;
  }
  const upward = new V(0, 1, 0.3).normalize();
  function outward(p: T.Vector3, out: T.Vector3) {
    const at = (x: number, y: number) => {
      const { u, v } = locate(x, y);
      return panel(u, v).z;
    };
    const { hi } = locate(p.x, p.y);
    const y = Math.min(p.y, hi - 0.25),
      e = 0.2;
    out
      .set(
        -(at(p.x + e, y) - at(p.x - e, y)) / (2 * e),
        -(at(p.x, y + e) - at(p.x, y - e)) / (2 * e),
        1,
      )
      .normalize();
    const over = Math.min(1, Math.max(0, (p.y - hi + 0.5) / 1.1));
    return out.lerp(upward, over * over * (3 - 2 * over)).normalize();
  }

  for (const side of [-1, 1]) {
    patch(
      leather,
      144,
      80,
      (u, v) => panel(u, v, side),
      (u, v, p) => {
        const depth = panel(u, 1).y - p.y;
        const seam =
          0.24 * bell((depth - 0.91) / 0.21) + 0.21 * bell(v / 0.039);
        return 1 - seam - 0.09 * bell((v - 0.08) / 0.1);
      },
    );
    const rim = (u: number, v: number) =>
      panel(u, 1 - (v * 0.94) / (panel(u, 1).y - panel(u, 0).y), side).add(
        new V(0, 0.025, side * 0.066),
      );
    patch(trim, 100, 10, rim, (_, v) => 0.91 + 0.09 * sin(v * PI));
    cord(ink, (t) => rim(t, 1), 0.056, 100);
    stitches((t) => rim(t, 0.22).add(new V(0, 0, side * 0.014)), 104);
    cord(ink, (t) => panel(t, 0, side), 0.074, 100);
    const edge = side === 1 ? 1 : 0;
    cord(ink, (t) => panel(edge, t, side), 0.067, 20);
    cord(ink, (t) => panel(1 - edge, t, side), 0.067, 20);
    patch(leather, 20, 12, (u, v) =>
      panel(edge, u, -1).lerp(panel(edge, u), v),
    );
  }
  patch(leather, 100, 16, (u, v) => panel(u, 0, -1).lerp(panel(u, 0), v));
  cord(thread, (t) => zip(t, 0.5), 0.18, 100);
  const tooth = new RoundedBoxGeometry(0.132, 0.15, 0.42, 1, 0.041);
  for (let i = 0; i < 134; i++) {
    const u = 0.5 + Math.asin((i - 66.5) / 69) / PI;
    const delta = zip(u + 0.001, 0.5).sub(zip(u, 0.5));
    const center = zip(u, 0.5).add(new V(0, 0.14, 0));
    add(
      tooth
        .clone()
        .rotateZ(Math.atan2(delta.y, delta.x))
        .translate(...center.toArray()),
      nickel,
    );
  }
  // Nickel slider riding the teeth; the leather pull hangs from its bridge and
  // is simulated (see pull.ts) so it swings with the bag.
  const slideU = 0.5 + Math.asin(-9.2 / 12.51) / PI;
  const slide = zip(slideU, 0.5);
  const run = zip(slideU + 0.002, 0.5).sub(slide).normalize();
  const slant = Math.atan2(run.y, run.x);
  box(nickel, slide.clone().add(new V(0, 0.27, 0)), 0.95, 0.36, 0.74, slant, 0.1);
  box(nickel, slide.clone().add(new V(0, 0.49, 0.02)), 0.7, 0.1, 0.5, slant, 0.04);
  cord(
    nickel,
    (t) =>
      slide
        .clone()
        .addScaledVector(run, (t - 0.5) * 0.5)
        .add(new V(0, 0.56 + 0.07 * sin(PI * t), 0.18)),
    0.055,
    10,
  );
  const hinge = slide.clone().add(new V(0, 0.62, 0.2));
  const pull = createPull({
    anchor: hinge,
    rest: [
      new V(-8.6, 16.62, 1.7),
      new V(-8.2, 15.4, 2.85),
      new V(-7.85, 13, 3.5),
      new V(-7.25, 8.2, 3.98),
    ],
    length: 10.8,
    collide,
    outward,
    leather: trim,
    ink,
    nickel,
  });
  bag.add(pull.group);

  // Sweep a flat, edge-painted strap along each fold through the nickel ring.
  function strap(
    points: number[][],
    length: number,
    looseEnd = false,
    // Which face is outermost at the end (+1 or -1), and an optional sewn
    // attachment given in cm from the end: a box stitch with a cross.
    outside = -1,
    tack?: [number, number],
  ) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y]) => new V(x, y, 0)),
    );
    curve.arcLengthDivisions = 800;
    const total = curve.getLength();
    const surface = (u: number, v: number, side: number) => {
      // A rounded, sealed end (about 1 cm) with matching topstitching.
      if (looseEnd)
        u -=
          (0.99 / total) *
          u ** ((14 * total) / 22) *
          (1 - sqrt(1 - (2 * v - 1) ** 2));
      const tangent = curve.getTangentAt(u);
      const crown =
        0.115 * side + 0.047 * sin(PI * v) + 0.083 * (v - 0.5) * sin(13 * u);
      return curve
        .getPointAt(u)
        .add(new V(-tangent.y * crown, tangent.x * crown, (v - 0.5) * 2.85));
    };
    for (const end of [0, 1])
      patch(ink, 22, 1, (u, v) => surface(end, u, 2 * v - 1));
    if (looseEnd)
      stitches(
        (t) => surface(1 - 0.2 / total, 0.07 + 0.86 * t, outside * 1.07),
        11,
      );
    if (tack) {
      const [a, b] = tack.map((d) => 1 - d / total);
      const face = (u: number, v: number) => surface(u, v, outside * 1.07);
      for (const u of [a, b]) stitches((t) => face(u, 0.14 + 0.72 * t), 12);
      stitches((t) => face(a + (b - a) * t, 0.14 + 0.72 * t), 14);
      stitches((t) => face(a + (b - a) * t, 0.86 - 0.72 * t), 14);
    }
    for (const sign of [-1, 1]) {
      patch(
        trim,
        length * 3,
        12,
        (u, v) => surface(u, v, sign),
        (_, v, p) => {
          const edge = Math.min(v, 1 - v);
          const keeper =
            p.x < 0
              ? 0.26 *
                (bell((p.y - 30.6) / 0.82) +
                  bell((p.y - 20.86) / 0.82) +
                  bell((p.y - 46) / 4))
              : 0;
          return (
            1 -
            0.16 * bell(edge / 0.06) -
            0.12 * bell((edge - 0.07) / 0.03) -
            keeper
          );
        },
      );
      patch(ink, length * 3, 1, (u, v) =>
        surface(u, sign === 1 ? 1 : 0, 2 * v - 1),
      );
      for (const rail of [0.07, 0.93])
        stitches((t) => surface(t, rail, sign * 1.06), length * 4);
    }
  }
  strap(
    [
      [-6.94, 38.25],
      [-7.04, 36.4],
      [-7.36, 36.12],
      [-7.54, 36.45],
      [-6, 44],
      [-4.56, 52],
      [-3.46, 54.95],
      [-1.36, 56.58],
      [0.5, 56.57],
      [2.47, 55.04],
      [3.88, 51.8],
      [6.6, 40],
      [10.1, 26],
      [11.98, 19.4],
      [12.86, 17.2],
      [13.18, 15],
      [13.2, 13],
      [12.86, 10.4],
    ],
    80,
    true,
    1,
    [4.7, 2.3],
  );
  strap(
    [
      [-12.27, 16.6],
      [-12.46, 18.1],
      [-11, 24],
      [-9.22, 30.8],
      [-9.3, 33.34],
      [-8.8, 34.12],
      [-8.15, 34.19],
      [-7.67, 33.52],
      [-8.93, 30.5],
      [-10.85, 23.8],
      [-12.31, 17],
    ],
    40,
  );
  strap(
    [
      [-9.51, 30.6],
      [-11.32, 23.4],
      [-12.99, 17],
      [-13.18, 13],
      [-12.68, 9.45],
    ],
    22,
    true,
  );
  const ring = new T.CatmullRomCurve3(
    [
      [-7.3, 36.48, -1.32],
      [-7.3, 36.48, 1.32],
      [-7.42, 36.24, 1.63],
      [-8.32, 34, 1.63],
      [-8.42, 33.76, 1.29],
      [-8.42, 33.76, -1.29],
      [-8.32, 34, -1.63],
      [-7.42, 36.24, -1.63],
    ].map((p) => new V(...p)),
    true,
    "catmullrom",
    0.23,
  );
  add(new T.TubeGeometry(ring, 80, 0.113, 10, true), nickel);
  // Edge-painted keepers wrapped around the strap: a rounded band with an
  // inner face, painted edges and a slightly pinched waist.
  function band(
    centre: T.Vector3,
    angle: number,
    deep: number,
    across: number,
    tall: number,
    shift = 0,
  ) {
    const along = new V(-sin(angle), cos(angle), 0),
      out = new V(cos(angle), sin(angle), 0),
      side = new V(0, 0, 1);
    const at = (u: number, v: number, grow: number) => {
      const a = 2 * PI * u,
        cs = cos(a),
        sn = sin(a);
      const px = Math.sign(cs) * Math.abs(cs) ** 0.36,
        pz = Math.sign(sn) * Math.abs(sn) ** 0.36;
      const waist = 1 - 0.035 * sin(PI * v);
      return centre
        .clone()
        .addScaledVector(out, (deep / 2 + grow) * px * waist + shift)
        .addScaledVector(side, (across / 2 + grow) * pz)
        .addScaledVector(along, (v - 0.5) * tall);
    };
    patch(
      trim,
      72,
      6,
      (u, v) => at(u, v, 0.07),
      (_, v) => 1 - 0.14 * bell(Math.min(v, 1 - v) / 0.09),
    );
    patch(trim, 72, 2, (u, v) => at(u, v, -0.07));
    for (const edge of [0, 1])
      patch(ink, 72, 1, (u, v) => at(u, edge, -0.07 + 0.14 * v));
  }
  for (const [x, y] of [
    [-9.14, 30.59],
    [-12.1, 20.86],
  ])
    band(new V(x, y, 0), -0.22, 1.12, 3.1, 0.95);
  // The pouch loops hug the strap and run back onto the pouch.
  for (const [x, y] of [
    [-6.09, 44.1],
    [-5.26, 48.5],
  ])
    band(new V(x, y, 0), -0.2, 0.86, 3.04, 0.95, -0.22);
  for (const [x, y] of [
    [-10.89, 25.3],
    [-11.94, 21.9],
  ]) {
    add(
      new T.SphereGeometry(0.23, 18, 12).scale(0.62, 1, 1).translate(x, y, 0),
      nickel,
    );
  }

  // Detachable pouch on the outside of the left shoulder strap.
  const local = (x: number, y: number, z: number) =>
    new V(-z, y, x)
      .applyAxisAngle(new V(0, 0, 1), -0.18)
      .add(new V(-6.14, 46.1, 0));
  const pocket = (u: number, v: number, w: number) => {
    const s = 2 * u - 1;
    // Soft gussets: the side walls belly out and the corners roll over.
    const belly = 0.16 * sin(PI * w) * sin(PI * Math.min(1, v * 1.25)) ** 0.6;
    return local(
      s * (2.68 + belly * s ** 6) - s * 0.08 * w ** 3,
      -4 +
        1.36 * (1 - sqrt(1 - s ** 4)) +
        v * (6.82 - 1.36 * (1 - sqrt(1 - s ** 4))),
      w *
        (1.66 +
          0.65 * (1 - s ** 4) * sin(PI * v) -
          0.83 * (1 - v) ** 6 -
          0.17 *
            bell((Math.abs(s) + 1.72 * v - 1.09) / 0.083) *
            bell((v - 0.14) / 0.14)) +
        0.05,
    );
  };
  for (const edge of [0, 1]) {
    patch(
      pouch,
      56,
      40,
      (u, v) => pocket(u, v, edge),
      (u, v) => 1 - 0.47 * bell((v - 0.47 - 0.2 * (2 * u - 1) ** 2) / 0.12),
    );
    // Gussets darken toward the strap and under the flap; the top is in shade.
    patch(
      pouch,
      16,
      24,
      (u, v) => pocket(edge, v, u),
      (u, v) => 0.8 + 0.2 * u - 0.32 * bell((v - 1) / 0.12),
    );
    patch(
      pouch,
      42,
      12,
      (u, v) => pocket(u, edge, v),
      () => (edge ? 0.5 : 0.85),
    );
    cord(ink, (t) => pocket(edge, t, 0), 0.093);
    cord(ink, (t) => pocket(edge, t, 1), 0.07);
    cord(ink, (t) => pocket(t, 0, edge), 0.062);
    stitches(
      (t) => pocket(edge ? 0.966 : 0.034, t, 1).add(new V(-0.024, 0, 0)),
      27,
    );
  }
  stitches((t) => pocket(t, 0.026, 1).add(new V(-0.022, 0, 0)), 24);
  const flap = (u: number, v: number) => {
    const s = u * 2 - 1;
    const a = Math.min(1, 2 * v) * PI;
    return local(
      2.74 * s,
      2.82 +
        1.22 * sin(a) -
        Math.max(0, 2 * v - 1) * (1.78 + 2.15 * sqrt(1 - s * s)),
      1.16 - 1.22 * cos(a) + 0.11 * (1 - s * s) * v,
    );
  };
  patch(pouch, 60, 40, flap);
  for (const edge of [0, 1]) {
    cord(ink, (t) => flap(edge, t), 0.076);
    stitches((t) => flap(edge ? 0.966 : 0.034, t), 30);
  }
  cord(ink, (t) => flap(t, 1), 0.068);
  stitches((t) => flap(0.036 + 0.928 * t, 0.974), 29);
  cord(
    thread,
    (t) => local(0.56 * cos(t * 2 * PI), 0.16 + 0.56 * sin(t * 2 * PI), 2.525),
    0.043,
    36,
  );
  add(
    new T.SphereGeometry(0.57, 32, 20)
      .scale(0.45, 1, 1)
      .translate(...local(0, 0.16, 2.58).toArray()),
    pouch,
  );
  // Folded tab and small nickel D-ring under the pouch.
  box(pouch, local(-1.3, -4.3, 0.46), 0.3, 0.8, 0.92, -0.18, 0.12);
  cord(
    nickel,
    (t) => {
      if (t < 0.3) return local(-1.72 + 0.84 * (t / 0.3), -4.6, 0.46);
      const a = (PI * (t - 0.3)) / 0.7;
      return local(-1.3 + 0.42 * cos(a), -4.6 - 0.55 * sin(a), 0.46);
    },
    0.058,
    48,
  );
  for (const [material, geometries] of batches) {
    // Preserve shared vertices on curved panels when batching by material.
    for (const g of geometries) {
      if (!g.index)
        g.setIndex(
          Array.from({ length: g.attributes.position.count }, (_, i) => i),
        );
    }
    const merged = mergeGeometries(geometries);
    const mesh = new T.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bag.add(mesh);
  }
  // Reuse the six transparent letterforms used in the site's navigation.
  const widths = [418, 92, 407, 399, 450, 461].map((w) => (w / 520) * 0.94);
  let cursor = -(widths.reduce((a, b) => a + b, 0) + 0.75) / 2;

  for (const [i, letter] of [..."ziruva"].entries()) {
    const x = cursor + widths[i] / 2;
    const foil = finish(0xe5c17d, 0.3, 0.65);

    const mask = document.createElement("canvas");
    mask.width = Math.round(widths[i] * 160);
    mask.height = 150;
    const map = new T.CanvasTexture(mask);
    new T.ImageLoader(manager).load(
      "/images/logo/" + letter + ".png",
      (image) => {
        const context = mask.getContext("2d")!;
        context.drawImage(image, 0, 0, mask.width, mask.height);
        context.globalCompositeOperation = "source-in";
        context.fillStyle = "white";
        context.fillRect(0, 0, mask.width, mask.height);
        map.needsUpdate = true;
      },
    );
    foil.map = map;
    foil.transparent = true;
    const face = new T.PlaneGeometry(widths[i], 0.94, 4, 4);
    const pos = face.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const u = 0.5 + Math.asin((x + pos.getX(j)) / 12.93) / PI;
      const low = panel(u, 0).y;
      const v = (2.65 + pos.getY(j) - low) / (panel(u, 1).y - low);
      pos.setXYZ(j, x + pos.getX(j), 2.65 + pos.getY(j), panel(u, v).z + 0.021);
    }
    face.computeVertexNormals();
    bag.add(new T.Mesh(face, foil));
    cursor += widths[i] + 0.15;
  }
  return { bag, pull };
}
