import * as T from "three";

import { createKit, V, bell, sin, PI, abs, type Stage } from "./kit";

// La Douce: a structured saffiano work tote with accordion gussets, a double
// zip top and rolled handles on gold buckles. 36 × 27 × 14 cm.
export function createDouce(onLoaded: () => void) {
  const kit = createKit(
    {
      grain: "saffiano",
      color: 0x8c6a50,
      edge: 0x5a3f2c,
      thread: 0x7d5e47,
      roughness: 0.55,
      normalScale: 0.55,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
      span: 10,
    },
    onLoaded,
  );
  const { patch, cord, stitches, strap, rolled, ring, box, zipper, foil } = kit;
  const { leather, ink, gold, trim, lining } = kit.materials;
  const W = 36,
    H = 27,
    D = 14;
  const tri = (w: number) => 1 - abs(2 * w - 1);
  // The gussets fold inward more toward the top, as an accordion does.
  const pleat = (v: number) => 1.9 * v * v;
  function face(u: number, v: number, side: number) {
    const bulge =
      0.5 * sin(PI * u) ** 0.45 * sin(PI * v) ** 0.6 -
      0.12 * bell((v - 0.98) / 0.05) * sin(PI * u);
    return new V((u - 0.5) * W, v * H, side * (D / 2 + bulge));
  }
  function gusset(w: number, v: number, sx: number) {
    return new V(sx * (W / 2 - pleat(v) * tri(w) ** 1.2), v * H, (w - 0.5) * D);
  }
  const top = (u: number, w: number) => {
    const end = W / 2 - pleat(1) * tri(w) ** 1.2;
    return new V((2 * u - 1) * end, H - 0.35 * sin(PI * w) ** 0.6, (w - 0.5) * D);
  };
  const edgeShade = (u: number, v: number) =>
    1 -
    0.1 * bell(v / 0.04) -
    0.08 * bell((1 - v) / 0.03) -
    0.07 * bell(u / 0.02) -
    0.07 * bell((1 - u) / 0.02);
  for (const side of [-1, 1]) {
    patch(leather, 72, 56, (u, v) => face(u, v, side), edgeShade, side > 0 ? 0 : 0.37);
    patch(
      leather,
      24,
      56,
      (w, v) => gusset(w, v, side),
      (w, v) => 1 - 0.28 * bell((w - 0.5) / 0.06) * v - 0.06 * bell(v / 0.05),
      0.2,
    );
    for (const t of [0, 1]) {
      cord(ink, (s) => face(t, s, side).add(new V(t ? 0.05 : -0.05, 0, 0)), 0.13, 40);
      cord(ink, (s) => gusset(s, t, side), 0.11, 24);
    }
    cord(ink, (s) => face(s, 0, side), 0.13, 60);
    cord(ink, (s) => face(s, 1, side), 0.12, 60);
    stitches((s) => face(0.01 + 0.98 * s, 0.975, side).add(new V(0, 0, side * 0.02)), 120);
  }
  patch(leather, 60, 20, (u, w) => new V((u - 0.5) * W, 0, (w - 0.5) * D), () => 0.55);
  // Top: three panels separated by two zips, the middle one slightly sunken.
  patch(trim, 60, 24, top, (_, w) => 0.86 - 0.2 * bell((abs(w - 0.5) - 0.23) / 0.04));
  for (const w of [0.27, 0.73]) {
    zipper(
      (s) => top(0.02 + 0.96 * s, w).add(new V(0, 0.02, 0)),
      150,
      gold,
      new V(0, 1, 0),
    );
    // Slider parked at the left end with a short leather pull.
    const p = top(0.05, w);
    box(gold, p.clone().add(new V(0, 0.25, 0)), 1.0, 0.38, 0.74, new T.Euler(), 0.12);
    box(trim, p.clone().add(new V(-1.1, 0.42, 0)), 1.8, 0.18, 0.9, new T.Euler(0, 0, 0.25), 0.09);
    box(gold, p.clone().add(new V(-0.35, 0.47, 0)), 0.42, 0.14, 0.42, new T.Euler(), 0.06);
  }
  // Inside the open middle compartment only the lining shows.
  patch(lining, 30, 4, (u, w) => top(0.04 + 0.92 * u, 0.4 + 0.2 * w).add(new V(0, -0.05, 0)));

  // Handle tabs, buckles and rolled handles on both faces.
  for (const side of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const x = sx * 6.3;
      const u = 0.5 + x / W;
      const on = (y: number, lift = 0.17) => {
        const p = face(u, Math.min(1, y / H), side);
        return p.add(new V(0, Math.max(0, y - H), side * lift));
      };
      const tab = strap(
        [on(H - 7.4), on(H - 4), on(H - 0.8), on(H, 0.32), on(H + 1.5, 0.45)],
        2.4,
        0.28,
        () => new V(1, 0, 0),
      );
      // Rounded tip of the tab.
      const tip = on(H - 7.4);
      for (const s of [-1, 1])
        patch(trim, 16, 2, (a, r) =>
          tip.clone().add(
            new V(1.2 * r * Math.cos(PI + PI * a), 1.2 * r * Math.sin(PI + PI * a), s * 0.14),
          ),
        );
      cord(ink, (a) => tip.clone().add(new V(1.2 * Math.cos(PI + PI * a), 1.2 * Math.sin(PI + PI * a), 0)), 0.15, 20);
      stitches((a) => tip.clone().add(new V(0.95 * Math.cos(PI + PI * a), 0.95 * Math.sin(PI + PI * a), side * 0.16)), 8);
      void tab;
      const buckle = on(H + 2.15, 0.5);
      ring(gold, buckle, new V(0, 0, 1), 0.78, 0.17, 1.65);
      box(gold, buckle.clone().add(new V(0, -0.05, 0)), 0.2, 1.4, 0.26, new T.Euler(), 0.08);
    }
    const zf = side * (D / 2 + 0.62);
    const handle = (sx: number) => [
      new V(sx * 6.3, H + 2.5, zf),
      new V(sx * 6.45, H + 5.5, zf - side * 0.4),
      new V(sx * 6.35, H + 11, zf - side * 2.2),
      new V(sx * 5.2, H + 17.2, zf - side * 4.2),
      new V(sx * 2.8, H + 20.7, zf - side * 5.4),
    ];
    const points = [...handle(-1), new V(0, H + 21.5, zf - side * 5.8), ...handle(1).reverse()];
    const centre = new V(0, H + 9, zf - side * 2);
    rolled(points, 0.62, (p) => centre.clone().sub(p));
    // Leather wraps where each handle loops through its buckle.
    for (const sx of [-1, 1])
      box(trim, new V(sx * 6.3, H + 3.0, zf), 1.5, 1.6, 1.5, new T.Euler(), 0.55);
  }
  foil("ZIRUVA", 7.6, (x, y) => {
    const u = 0.5 + x / W,
      v = (H - 5.1 + y) / H;
    return face(u, v, 1).add(new V(0, 0, 0.03));
  });
  const bag = kit.finish();
  bag.name = "La Douce • Cognac Saffiano";
  const stage: Stage = { halfWidth: 24, halfHeight: 32, floor: -25, yaw: 0.34, pitch: 0.12 };
  return { bag, stage };
}
