import * as T from "three";

import { createKit, V, bell, sin, cos, PI, max, min, type Stage } from "./kit";

// La Lune: an asymmetric cognac shoulder bag. The top line falls from the tall
// left shoulder to the right, where three gold rings link the strap. 24 × 18 × 7 cm.
export function createLune(onLoaded: () => void) {
  const kit = createKit(
    {
      grain: "saffiano",
      color: 0xa8532f,
      edge: 0x6a2c15,
      thread: 0x8a4426,
      roughness: 0.5,
      normalScale: 0.4,
      clearcoat: 0.3,
      clearcoatRoughness: 0.38,
      span: 8,
    },
    onLoaded,
  );
  const { patch, cord, stitches, strap, ring, box, zipper, foil } = kit;
  const { leather, ink, gold, trim } = kit.materials;
  // Half-widths of the outline: the left side swells, the right is straighter.
  const reach = (s: number, v: number) =>
    s < 0
      ? 11.2 + 0.9 * sin(PI * v) - 2.3 * v ** 2.2
      : 11.7 + 0.25 * sin(PI * v) - 1.1 * v ** 2;
  const bottomAt = (u: number) => {
    const c = max(0, cos(PI * (u - 0.5)));
    return 7.2 * (1 - c ** 0.62) ** 1.45;
  };
  const topAt = (u: number) => {
    const s = sin(PI * (u - 0.5));
    return 13.5 + 4.7 * (1 - u) ** 1.75 - 0.7 * s ** 18;
  };
  function panel(u: number, v: number, side = 1) {
    const a = PI * (u - 0.5),
      s = sin(a),
      c = max(0, cos(a));
    const lo = bottomAt(u),
      hi = topAt(u);
    const y = lo + (hi - lo) * v;
    const x = s * reach(s, v);
    const z =
      2.9 -
      0.5 * (y / 18) ** 2 +
      0.55 * (c * sin(PI * v)) ** 0.6 +
      0.04 * sin(1.3 * x + 0.7 * y) * c * sin(PI * v);
    return new V(x, y, z * side);
  }
  function locate(x: number, y: number) {
    let u = 0.5,
      v = 0.3;
    for (let i = 0; i < 4; i++) {
      const s = Math.max(-0.999, Math.min(0.999, x / reach(x, v)));
      u = 0.5 + Math.asin(s) / PI;
      v = Math.max(0, Math.min(1, (y - bottomAt(u)) / (topAt(u) - bottomAt(u))));
    }
    return { u, v };
  }
  for (const side of [-1, 1]) {
    patch(
      leather,
      110,
      64,
      (u, v) => panel(u, v, side),
      (u, v) => 1 - 0.1 * bell(v / 0.03) - 0.12 * bell((1 - v) / 0.03),
      side > 0 ? 0 : 0.41,
    );
    cord(ink, (t) => panel(t, 0, side).add(new V(0, -0.02, side * 0.05)), 0.14, 100);
    cord(ink, (t) => panel(t, 1, side).add(new V(0, 0.03, side * 0.05)), 0.13, 100);
    for (const e of [0, 1])
      cord(ink, (t) => panel(e, t, side).add(new V(0, 0, side * 0.05)), 0.13, 24);
    stitches((t) => panel(0.03 + 0.94 * t, 0.955, side).add(new V(0, 0, side * 0.02)), 90);
  }
  // Gusset: a single strip running under the base and up both ends.
  patch(leather, 100, 14, (u, w) => panel(u, 0, -1).lerp(panel(u, 0), w), (_, w) => 0.6 + 0.2 * Math.sin(PI * w));
  for (const e of [0, 1])
    patch(leather, 24, 14, (t, w) => panel(e, t, -1).lerp(panel(e, t), w), () => 0.8, 0.3);
  // Zip top with gold teeth and a slim tape either side.
  const zip = (u: number, w: number) =>
    panel(u, 1, -1)
      .lerp(panel(u, 1), w)
      .add(new V(0, 0.22 * sin(PI * w), 0));
  patch(trim, 100, 20, zip, (_, w) => 1 - 0.5 * bell((w - 0.5) / 0.09));
  zipper((t) => zip(0.015 + 0.97 * t, 0.5), 120, gold, new V(0, 1, 0));
  const slide = zip(0.06, 0.5);
  box(gold, slide.clone().add(new V(0, 0.3, 0)), 1.0, 0.4, 0.78, new T.Euler(0, 0, 0.55), 0.12);
  box(gold, slide.clone().add(new V(-0.5, 0.95, 0)), 0.5, 1.4, 0.16, new T.Euler(0, 0, 0.45), 0.07);

  // Shoulder strap, laid flat with its width across the gusset.
  const path = [
    [-8.9, 20.3],
    [-8.65, 22.8],
    [-7.5, 26.9],
    [-5.4, 30.9],
    [-2.7, 33.6],
    [-0.2, 34.3],
    [2.3, 33.3],
    [4.6, 30.4],
    [6.5, 26.4],
    [7.7, 23.3],
    [8.3, 21.4],
  ].map(([x, y]) => new V(x, y, 0));
  strap(path, 1.45, 0.3, (_, t) => new V().crossVectors(t, new V(0.25, 0, 1)));
  // Left: the strap loops through a small gold ring held by a leather tab.
  const left = panel(0.035, 1);
  ring(gold, new V(-8.95, 19.55, 0), new V(1, 0, 0), 0.62, 0.17, 1.6);
  strap(
    [new V(left.x, left.y - 0.6, 0), new V(-9.05, left.y + 0.2, 0), new V(-8.95, 19.2, 0)],
    1.6,
    0.28,
    () => new V(0, 0, 1),
    { stitch: false },
  );
  box(trim, new V(-8.9, 20.6, 0), 0.75, 1.3, 2.5, new T.Euler(0, 0, -0.05), 0.2);
  // Right: three linked gold rings drop from the strap to the bag.
  const anchor = panel(0.985, 1);
  const links = [
    new V(8.55, 20.05, 0),
    new V(9.45, 18.05, 0),
    new V(10.25, 16.05, 0),
  ];
  links.forEach((p, i) =>
    ring(gold, p, new V(sin(i % 2 ? -0.55 : 0.55), 0, cos(0.55)), 0.98, 0.23),
  );
  box(trim, new V(8.4, 21.4, 0), 0.9, 1.4, 2.5, new T.Euler(0, 0, 0.3), 0.2);
  strap(
    [new V(anchor.x - 0.25, anchor.y - 0.9, 0), new V(anchor.x - 0.15, anchor.y + 0.4, 0), new V(10.6, 15.3, 0)],
    1.6,
    0.28,
    () => new V(0, 0, 1),
    { stitch: false },
  );
  foil("ZIRUVA", 5.6, (x, y) => {
    const { u, v } = locate(x, 3.0 + y);
    return panel(u, v).add(new V(0, 0, 0.035));
  });
  void min;
  const bag = kit.finish();
  bag.name = "La Lune • Heritage Cognac";
  const stage: Stage = { halfWidth: 17, halfHeight: 23, floor: -18, yaw: 0.2, pitch: 0.07 };
  return { bag, stage };
}
