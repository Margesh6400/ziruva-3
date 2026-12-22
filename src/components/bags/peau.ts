import * as T from "three";

import { createKit, V, bell, sin, PI, abs, type Stage } from "./kit";

// La Peau: a croc-embossed noir shopper. The accordion gussets narrow toward a
// zipped top, flat handles rise from the rim and a crossbody strap clips to
// nickel rings on each side. 30 × 24 × 13 cm.
export function createPeau(onLoaded: () => void) {
  const kit = createKit(
    {
      grain: "croc",
      color: 0x22201d,
      edge: 0x141210,
      thread: 0x2a2724,
      roughness: 0.42,
      normalScale: 0.75,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
      sheen: 0.1,
      span: 13,
    },
    onLoaded,
  );
  const { patch, cord, stitches, strap, ring, box, zipper, foil } = kit;
  const { leather, ink, nickel, trim, lining } = kit.materials;
  const H = 24;
  const half = (v: number) => 15 + 1.1 * v ** 1.4;
  const depth = (v: number) => 6.5 - 4.4 * v ** 1.25;
  const tri = (w: number) => 1 - abs(2 * w - 1);
  const pleat = (v: number) => 3.0 * v ** 1.1;
  function face(u: number, v: number, side: number) {
    const bulge =
      0.9 * sin(PI * u) ** 0.5 * sin(PI * v) ** 0.8 +
      0.05 * sin(5 * u + 3 * v) * sin(PI * u) * sin(PI * v);
    return new V((2 * u - 1) * half(v), v * H, side * (depth(v) + bulge));
  }
  function gusset(w: number, v: number, sx: number) {
    return new V(
      sx * (half(v) - pleat(v) * tri(w) ** 1.1),
      v * H,
      (2 * w - 1) * depth(v),
    );
  }
  const top = (u: number, w: number) => face(u, 1, -1).lerp(face(u, 1, 1), w).add(new V(0, 0.25 * sin(PI * w), 0));
  for (const side of [-1, 1]) {
    patch(
      leather,
      80,
      64,
      (u, v) => face(u, v, side),
      (u, v) => 1 - 0.12 * bell(v / 0.04) - 0.06 * bell(u / 0.02) - 0.06 * bell((1 - u) / 0.02),
      side > 0 ? 0 : 0.43,
    );
    patch(
      leather,
      24,
      56,
      (w, v) => gusset(w, v, side),
      (w, v) => 0.92 - 0.35 * bell((w - 0.5) / 0.07) * v ** 0.7,
      0.21,
    );
    cord(ink, (t) => face(t, 1, side).add(new V(0, 0.04, side * 0.05)), 0.13, 60);
    cord(ink, (t) => face(t, 0, side), 0.13, 60);
    for (const e of [0, 1]) cord(ink, (t) => face(e, t, side), 0.11, 30);
    stitches((t) => face(0.012 + 0.976 * t, 0.97, side).add(new V(0, 0, side * 0.02)), 100);
    for (const e of [0, 1]) cord(ink, (t) => gusset(t, e, side), 0.1, 20);
  }
  patch(leather, 60, 20, (u, w) => face(u, 0, -1).lerp(face(u, 0, 1), w), () => 0.5, 0.11);
  patch(trim, 80, 14, top, (_, w) => 0.95 - 0.5 * bell((w - 0.5) / 0.1));
  zipper((t) => top(0.01 + 0.98 * t, 0.5), 140, nickel, new V(0, 1, 0));
  // The zip runs out past the left gusset into a pointed tab.
  const tail = top(0, 0.5);
  box(trim, tail.clone().add(new V(-1.0, 0.15, 0)), 2.4, 0.3, 1.5, new T.Euler(0, 0, 0.12), 0.14);
  box(nickel, top(0.07, 0.5).add(new V(0, 0.3, 0)), 1.0, 0.36, 0.72, new T.Euler(), 0.1);
  patch(lining, 20, 2, (u, w) => top(0.02 + 0.96 * u, 0.42 + 0.16 * w).add(new V(0, -0.1, 0)));

  // Flat handles, stitched along both edges, rising from inside the rim.
  for (const side of [-1, 1]) {
    const zf = side * (depth(1) + 0.32);
    const points = [
      new V(-6.2, H - 2.2, zf),
      new V(-6.35, H + 0.6, zf),
      new V(-6.1, H + 7, zf - side * 0.6),
      new V(-4.8, H + 16, zf - side * 1.2),
      new V(-2.6, H + 22.6, zf - side * 1.6),
      new V(0, H + 24.4, zf - side * 1.75),
      new V(2.6, H + 22.6, zf - side * 1.6),
      new V(4.8, H + 16, zf - side * 1.2),
      new V(6.1, H + 7, zf - side * 0.6),
      new V(6.35, H + 0.6, zf),
      new V(6.2, H - 2.2, zf),
    ];
    strap(points, 1.8, 0.36, (_, t) => new V().crossVectors(t, new V(0, 0, 1)));
    // Box stitches where the handle ends are sewn to the rim.
    for (const x of [-6.2, 6.2])
      stitches(
        (t) => new V(x - 0.8 + 1.6 * t, H - 1.6, zf + side * 0.2),
        6,
      );
  }

  // Nickel rings on tabs at each gusset, a swivel hook on each, and the
  // detachable crossbody strap draped behind the bag.
  const hooks: T.Vector3[] = [];
  for (const sx of [-1, 1]) {
    const v = 0.74;
    const base = gusset(0.5, v, sx);
    box(trim, base.clone().add(new V(sx * 0.2, 0.6, 0)), 0.42, 2.2, 1.6, new T.Euler(), 0.15);
    const dRing = base.clone().add(new V(sx * 0.55, -0.4, 0));
    ring(nickel, dRing, new V(0, 0, 1), 0.62, 0.12, 1);
    // Snap hook: a long loop with a barrel at the top and a ring at the bottom.
    const hook = dRing.clone().add(new V(sx * 0.15, -2.1, 0));
    ring(nickel, hook, new V(1, 0, 0), 0.9, 0.13, 0.55);
    box(nickel, hook.clone().add(new V(0, 1.15, 0)), 0.42, 0.55, 0.42, new T.Euler(), 0.18);
    const eye = hook.clone().add(new V(0, -1.4, 0));
    ring(nickel, eye, new V(1, 0, 0), 0.55, 0.12, 1.3);
    hooks.push(eye.add(new V(0, -0.5, 0)));
  }
  const behind = -(depth(0.05) + 1.4);
  const [l, r] = hooks;
  const drape = [
    r,
    new V(r.x + 0.4, r.y - 5, -0.4),
    new V(r.x + 0.3, 6.5, -2.4),
    new V(r.x - 1.2, 2.2, behind + 0.6),
    new V(8, 1.0, behind),
    new V(0, 0.8, behind - 0.1),
    new V(-8, 1.0, behind),
    new V(l.x + 1.2, 2.2, behind + 0.6),
    new V(l.x - 0.3, 6.5, -2.4),
    new V(l.x - 0.4, l.y - 5, -0.4),
    l,
  ];
  strap(drape, 2.0, 0.34, (p, t) => {
    const out = new V(p.x, 0, p.z * 1.6).normalize();
    return new V().crossVectors(t, out);
  });
  foil("ZIRUVA", 7.2, (x, y) => {
    const v = (H - 5.8 + y) / H;
    return face(0.5 + x / (2 * half(v)), v, 1).add(new V(0, 0, 0.04));
  });
  const bag = kit.finish();
  bag.name = "La Peau • Noir Croc";
  const stage: Stage = { halfWidth: 23, halfHeight: 32, floor: -25, yaw: -0.45, pitch: 0.1 };
  return { bag, stage };
}
