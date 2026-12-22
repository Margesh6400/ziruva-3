import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Shared pattern-cutting helpers for the procedural bags. Every model is
// drafted in centimetres with the front panel facing +Z and the base at y = 0.
export const V = T.Vector3;
export type Point = (u: number) => T.Vector3;
export type Surface = (u: number, v: number) => T.Vector3;
export const bell = (x: number) => Math.exp(-x * x);
export const { sin, cos, PI, sqrt, abs, max, min } = Math;

export interface LeatherSpec {
  grain: "croc" | "saffiano";
  color: number;
  // Edge paint and piping; usually a deeper shade of the hide.
  edge: number;
  thread: number;
  roughness: number;
  normalScale: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen?: number;
  // Centimetres covered by one texture tile.
  span: number;
}

export function createKit(spec: LeatherSpec, onLoaded: () => void) {
  const group = new T.Group();
  const manager = new T.LoadingManager(onLoaded);
  const loader = new T.TextureLoader(manager);
  function tile(name: string) {
    const map = loader.load(`/models/grain/${spec.grain}-${name}.webp`);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  const finish = (color: number, roughness = 0.54, metalness = 0) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      side: T.DoubleSide,
    });
  const leather = new T.MeshPhysicalMaterial({
    color: spec.color,
    roughness: spec.roughness,
    side: T.DoubleSide,
    map: tile("dye"),
    roughnessMap: tile("rough"),
    normalMap: tile("normal"),
    normalScale: new T.Vector2(spec.normalScale, spec.normalScale),
    clearcoat: spec.clearcoat,
    clearcoatRoughness: spec.clearcoatRoughness,
    sheen: spec.sheen ?? 0.2,
    sheenRoughness: 0.6,
    sheenColor: new T.Color(spec.color).lerp(new T.Color(0xffffff), 0.5),
    vertexColors: true,
  });
  leather.map!.colorSpace = T.SRGBColorSpace;
  if (spec.grain === "croc") {
    // The polished coat sits on each scale, so highlights break up across them.
    leather.clearcoatNormalMap = leather.normalMap;
    leather.clearcoatNormalScale = new T.Vector2(0.4, 0.4);
  }
  // Straps and tabs are cut from a tighter part of the hide.
  const trim = leather.clone();
  trim.normalScale.setScalar(spec.normalScale * 0.8);
  const ink = finish(spec.edge, 0.42);
  ink.normalMap = leather.normalMap;
  ink.normalScale.setScalar(0.15);
  const thread = finish(spec.thread, 0.7);
  thread.normalMap = leather.normalMap;
  thread.normalScale.setScalar(0.3);
  const gold = finish(0xe2b867, 0.24, 1);
  const nickel = finish(0xe4ded2, 0.2, 0.96);
  const lining = finish(spec.edge, 0.8);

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
  const length = (path: Point) => {
    let total = 0;
    for (let i = 0; i < 24; i++)
      total += path(i / 24).distanceTo(path((i + 1) / 24));
    return total;
  };
  // A parametric panel. UVs follow arc length so the grain keeps its scale.
  function patch(
    m: T.Material,
    n: number,
    k: number,
    point: Surface,
    shade?: (u: number, v: number, p: T.Vector3) => number,
    offset = 0,
  ) {
    const g = new T.PlaneGeometry(1, 1, n, k);
    const width = length((t) => point(t, 0.5)),
      height = length((t) => point(0.5, t));
    const span = m === trim ? spec.span * 0.8 : spec.span;
    const colors: number[] = [];
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= n; i++) {
        const p = point(i / n, j / k);
        g.attributes.position.setXYZ(j * (n + 1) + i, p.x, p.y, p.z);
        const s = shade?.(i / n, j / k, p) ?? 1;
        colors.push(s, s, s);
        g.attributes.uv.setXY(
          j * (n + 1) + i,
          ((i / n) * width) / span + offset,
          ((j / k) * height) / span + offset * 0.61,
        );
      }
    if (m.vertexColors)
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    add(g, m);
  }
  function cord(m: T.Material, path: Point, r = 0.065, segments = 64, closed = false) {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: segments + (closed ? 0 : 1) }, (_, i) => path(i / segments)),
      closed,
    );
    add(new T.TubeGeometry(curve, segments, r, 8, closed), m);
  }
  function stitches(path: Point, count: number, r = 0.026) {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: count + 1 }, (_, i) => path(i / count)),
    );
    for (let i = 0; i < count; i++) {
      const a = curve.getPointAt(i / count),
        b = curve.getPointAt((i + 0.61) / count);
      const g = new T.CylinderGeometry(r, r, a.distanceTo(b), 4, 1, true);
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
    rotation = new T.Euler(),
    r = 0.08,
  ) {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));
    g.applyQuaternion(new T.Quaternion().setFromEuler(rotation));
    add(g.translate(...p.toArray()), m);
  }
  // A ring of round wire, centred on p, lying in the plane with normal n.
  function ring(
    m: T.Material,
    p: T.Vector3,
    n: T.Vector3,
    radius: number,
    wire: number,
    scaleX = 1,
  ) {
    const g = new T.TorusGeometry(radius, wire, 12, 48).scale(scaleX, 1, 1);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new V(0, 0, 1), n.clone().normalize()),
    );
    add(g.translate(...p.toArray()), m);
  }
  // A flat, edge-painted strap swept along a path. `across` gives the width
  // direction at each point; the thickness runs perpendicular to it.
  function strap(
    points: T.Vector3[],
    width: number,
    thick: number,
    across: (p: T.Vector3, tangent: T.Vector3) => T.Vector3,
    opts: { rails?: number; segments?: number; stitch?: boolean } = {},
  ) {
    const curve = new T.CatmullRomCurve3(points);
    curve.arcLengthDivisions = 600;
    const total = curve.getLength();
    const segments = opts.segments ?? Math.max(24, Math.round(total * 3));
    const surface = (u: number, v: number, side: number) => {
      const p = curve.getPointAt(u),
        t = curve.getTangentAt(u);
      const a = across(p, t).normalize();
      const n = new V().crossVectors(t, a).normalize();
      const crown = side * (thick / 2) + side * 0.04 * sin(PI * v);
      return p.addScaledVector(a, (v - 0.5) * width).addScaledVector(n, crown);
    };
    for (const side of [-1, 1]) {
      patch(
        trim,
        segments,
        6,
        (u, v) => surface(u, v, side),
        (_, v) => 1 - 0.14 * bell(min(v, 1 - v) / 0.07),
      );
      patch(ink, segments, 1, (u, v) =>
        surface(u, side === 1 ? 1 : 0, 2 * v - 1),
      );
      if (opts.stitch !== false)
        for (const rail of [0.1, 0.9])
          stitches(
            (t) => surface(0.004 + 0.992 * t, rail, side * 1.08),
            Math.round(total * 2.6),
          );
    }
    for (const end of [0, 1])
      patch(ink, 6, 1, (u, v) => surface(end, u, 2 * v - 1));
    return { curve, surface, total };
  }
  // A rolled handle: a leather tube with a seam along its inner face.
  function rolled(points: T.Vector3[], r: number, inward: (p: T.Vector3) => T.Vector3) {
    const curve = new T.CatmullRomCurve3(points);
    const total = curve.getLength();
    const segments = Math.round(total * 3);
    const frames = curve.computeFrenetFrames(segments, false);
    const at = (u: number, a: number) => {
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const inn = inward(p).projectOnPlane(t).normalize();
      const side = new V().crossVectors(t, inn);
      return p
        .clone()
        .addScaledVector(inn, r * cos(a))
        .addScaledVector(side, r * sin(a));
    };
    void frames;
    patch(
      trim,
      segments,
      14,
      (u, v) => at(u, 2 * PI * v),
      (_, v) => 1 - 0.25 * bell((v - 0) / 0.05) - 0.25 * bell((v - 1) / 0.05),
    );
    // Seam welt and stitching on the inner face of the handle.
    cord(ink, (u) => at(u, 0).multiplyScalar(1), r * 0.18, segments);
    for (const s of [-0.32, 0.32])
      stitches((u) => at(0.01 + 0.98 * u, s), Math.round(total * 2.4));
    for (const end of [0, 1]) {
      const p = curve.getPointAt(end);
      const t = curve.getTangentAt(end);
      const cap = new T.CircleGeometry(r, 14);
      cap.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 0, 1), t));
      add(cap.translate(...p.toArray()), ink);
    }
    return curve;
  }
  // Zipper teeth and tape along a path, with the slider at `at`.
  function zipper(path: Point, count: number, metal: T.Material, up: T.Vector3) {
    cord(thread, path, 0.17, 80);
    const tooth = new RoundedBoxGeometry(0.13, 0.15, 0.42, 1, 0.04);
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const a = path(u),
        b = path(min(1, u + 0.002));
      const dir = b.clone().sub(a).normalize();
      const q = new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().makeBasis(
          dir,
          up.clone(),
          new V().crossVectors(dir, up).normalize(),
        ),
      );
      add(
        tooth
          .clone()
          .applyQuaternion(q)
          .translate(...a.addScaledVector(up, 0.12).toArray()),
        metal,
      );
    }
  }
  // Gold foil lettering pressed into a panel. `place` maps local
  // coordinates (cm, centred on the word) onto the panel surface.
  function foil(
    word: string,
    width: number,
    place: (x: number, y: number) => T.Vector3,
    colour = 0xe7c27a,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "white";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = '500 128px "Cormorant Garamond", "Times New Roman", Georgia, serif';
    (c as unknown as { letterSpacing: string }).letterSpacing = "10px";
    c.fillText(word, 512, 86, 1000);
    // Trim the canvas to the inked area so `width` matches the lettering.
    const data = c.getImageData(0, 0, 1024, 160).data;
    let lo = 1024,
      hi = 0,
      top = 160,
      bottom = 0;
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 1024; x++)
        if (data[(y * 1024 + x) * 4 + 3] > 20) {
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    const pad = 4;
    lo -= pad;
    hi += pad;
    top -= pad;
    bottom += pad;
    const map = new T.CanvasTexture(canvas);
    map.offset.set(lo / 1024, 1 - bottom / 160);
    map.repeat.set((hi - lo) / 1024, (bottom - top) / 160);
    map.anisotropy = 4;
    const height = (width * (bottom - top)) / (hi - lo);
    const m = new T.MeshStandardMaterial({
      color: colour,
      roughness: 0.28,
      metalness: 0.75,
      map,
      transparent: true,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const face = new T.PlaneGeometry(width, height, 12, 3);
    const pos = face.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const p = place(pos.getX(j), pos.getY(j));
      pos.setXYZ(j, p.x, p.y, p.z);
    }
    face.computeVertexNormals();
    group.add(new T.Mesh(face, m));
  }
  function finishGroup() {
    for (const [material, geometries] of batches) {
      for (const g of geometries) {
        if (!g.index)
          g.setIndex(
            Array.from({ length: g.attributes.position.count }, (_, i) => i),
          );
        for (const name of Object.keys(g.attributes))
          if (!["position", "normal", "uv", "color"].includes(name))
            g.deleteAttribute(name);
      }
      const merged = mergeGeometries(geometries);
      const mesh = new T.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    batches.clear();
    return group;
  }
  return {
    group,
    materials: { leather, trim, ink, thread, gold, nickel, lining, finish },
    add,
    patch,
    cord,
    stitches,
    box,
    ring,
    strap,
    rolled,
    zipper,
    foil,
    finish: finishGroup,
  };
}
export type Kit = ReturnType<typeof createKit>;

// Frames given to the studio for each bag: the half extents of the
// orthographic view, where the bag stands, and the resting pose.
export interface Stage {
  halfWidth: number;
  halfHeight: number;
  // World y of the bag's base relative to the camera centre.
  floor: number;
  yaw: number;
  pitch: number;
}
