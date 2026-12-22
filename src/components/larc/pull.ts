import * as T from "three";

const V = T.Vector3;
const smooth = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

type Options = {
  /** Hinge on the slider bridge, in bag space (cm). */
  anchor: T.Vector3;
  /** Approximate resting drape, used only to seed the simulation. */
  rest: T.Vector3[];
  length: number;
  /** Pushes a bag-space point out of the bag body; true when it moved. */
  collide: (p: T.Vector3, radius: number) => boolean;
  /** Outward surface normal of the bag body near a bag-space point. */
  outward: (p: T.Vector3, out: T.Vector3) => T.Vector3;
  leather: T.Material;
  ink: T.Material;
  nickel: T.Material;
};

/**
 * A folded leather zipper pull simulated as a stiff verlet strand. The strand
 * lives in world space so the bag's swing produces real inertia, while
 * collisions are resolved against the bag body in its own frame.
 */
export function createPull(o: Options) {
  const count = 18;
  const segment = o.length / (count - 1);
  const gravity = new V(0, -981, 0);
  const radius = 0.13;
  const group = new T.Group();

  const pos = Array.from({ length: count }, () => new V());
  const prev = Array.from({ length: count }, () => new V());
  const push = Array.from({ length: count }, () => new V());
  let seeded = false;
  const anchorWorld = new V(),
    anchorLast = new V(),
    hinge = new V();
  const inverse = new T.Matrix4();
  const local = new V(),
    delta = new V(),
    velocity = new V();

  // Seed along the rest drape at equal arc length.
  const seed = new T.CatmullRomCurve3([o.anchor.clone(), ...o.rest]);
  const seedPoints = seed.getSpacedPoints(count - 1);

  // ---- Geometry: two strands of edge-painted leather plus hardware. ----
  const samples = 44;
  const width = 0.84,
    thickness = 0.15,
    start = 0.045,
    keeperAt = 0.15;
  const span = 8.6;
  type Strand = {
    faces: T.BufferGeometry;
    edges: T.BufferGeometry;
    sign: number;
    end: number;
  };
  function ribbon(sign: number): Strand {
    // Faces: front + back. Edges: left + right + tip cap.
    const faces = new T.BufferGeometry();
    const edges = new T.BufferGeometry();
    const fv = samples * 4,
      ev = samples * 4 + 4;
    faces.setAttribute("position", new T.BufferAttribute(new Float32Array(fv * 3), 3));
    edges.setAttribute("position", new T.BufferAttribute(new Float32Array(ev * 3), 3));
    const uv = new Float32Array(fv * 2);
    const colors = new Float32Array(fv * 3);
    for (let i = 0; i < samples; i++) {
      const s = i / (samples - 1);
      for (let k = 0; k < 4; k++) {
        const vtx = i * 4 + k;
        const across = k % 2;
        uv[vtx * 2] = (across * width) / span + (k < 2 ? 0 : 0.37) + sign * 0.21;
        uv[vtx * 2 + 1] = (s * o.length) / span;
        // A slightly darker band where the painted edge rolls onto the face.
        const tone = 0.97 - 0.05 * Math.exp(-((s - 1) ** 2) / 0.002);
        colors.set([tone, tone, tone], vtx * 3);
      }
    }
    faces.setAttribute("uv", new T.BufferAttribute(uv, 2));
    faces.setAttribute("color", new T.BufferAttribute(colors, 3));
    edges.setAttribute(
      "color",
      new T.BufferAttribute(new Float32Array(ev * 3).fill(1), 3),
    );
    const fi: number[] = [],
      ei: number[] = [];
    for (let i = 0; i < samples - 1; i++) {
      for (const [a, b, flip] of [
        [0, 1, false],
        [2, 3, true],
      ] as const) {
        const p = i * 4 + a,
          q = i * 4 + b,
          r = p + 4,
          t = q + 4;
        if (flip) fi.push(p, q, r, q, t, r);
        else fi.push(p, r, q, q, r, t);
      }
      for (const [a, b, flip] of [
        [0, 1, false],
        [2, 3, true],
      ] as const) {
        const p = i * 4 + a,
          q = i * 4 + b,
          r = p + 4,
          t = q + 4;
        if (flip) ei.push(p, q, r, q, t, r);
        else ei.push(p, r, q, q, r, t);
      }
    }
    const cap = samples * 4;
    ei.push(cap, cap + 1, cap + 2, cap, cap + 2, cap + 3);
    faces.setIndex(fi);
    edges.setIndex(ei);
    // Hand-cut strands are never quite equal; the back one is a little shorter.
    return { faces, edges, sign, end: sign < 0 ? 0.93 : 1 };
  }
  const strands = [ribbon(-1), ribbon(1)];
  for (const s of strands) {
    const face = new T.Mesh(s.faces, o.leather);
    const edge = new T.Mesh(s.edges, o.ink);
    for (const mesh of [face, edge]) {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  }
  const colored = (g: T.BufferGeometry) => {
    g.setAttribute(
      "color",
      new T.Float32BufferAttribute(
        new Float32Array(g.attributes.position.count * 3).fill(1),
        3,
      ),
    );
    return g;
  };
  // A wrapped keeper that binds the two layers just below the ring.
  const keeper = new T.Group();
  const band = new T.Mesh(
    colored(new T.CylinderGeometry(0.5, 0.5, 0.52, 28, 1, true)).scale(
      1.03,
      1,
      0.42,
    ),
    o.leather,
  );
  const lip = new T.Mesh(
    colored(new T.TorusGeometry(0.5, 0.028, 6, 28))
      .rotateX(Math.PI / 2)
      .scale(1.03, 1, 0.42),
    o.ink,
  );
  const lip2 = lip.clone();
  lip.position.y = 0.26;
  lip2.position.y = -0.26;
  keeper.add(band, lip, lip2);
  // Oval pull ring through the slider bridge.
  const ring = new T.Mesh(
    colored(new T.TorusGeometry(0.3, 0.07, 10, 28)).scale(1.05, 1.55, 1),
    o.nickel,
  );
  for (const m of [band, lip, lip2, ring]) m.castShadow = m.receiveShadow = true;
  group.add(keeper, ring);

  const curve = new T.CatmullRomCurve3(
    Array.from({ length: count }, () => new V()),
  );
  const point = new V(),
    tangent = new V(),
    normal = new V(),
    side = new V(),
    centre = new V(),
    basis = new T.Matrix4();
  function frame(s: number) {
    curve.getPoint(s, point);
    curve.getTangent(s, tangent);
    o.outward(point, normal);
    side.crossVectors(tangent, normal).normalize();
    normal.crossVectors(side, tangent).normalize();
  }
  function rebuild() {
    for (let i = 0; i < count; i++)
      curve.points[i].copy(pos[i]).applyMatrix4(inverse);
    for (const strand of strands) {
      const fp = strand.faces.attributes.position as T.BufferAttribute;
      const ep = strand.edges.attributes.position as T.BufferAttribute;
      const corner = (i: number, k: number, x: number, y: number) => {
        const vx = centre.x + side.x * x + normal.x * y,
          vy = centre.y + side.y * x + normal.y * y,
          vz = centre.z + side.z * x + normal.z * y;
        // Faces: 0,1 front ; 2,3 back. Edges: 0,1 left ; 2,3 right.
        fp.setXYZ(i * 4 + k, vx, vy, vz);
        return [vx, vy, vz] as const;
      };
      for (let i = 0; i < samples; i++) {
        const s = start + ((strand.end - start) * i) / (samples - 1);
        frame(s);
        // Stacked through the keeper, then side by side and gently splayed.
        const open = smooth((s - keeperAt) / 0.09);
        const after = Math.max(0, s - keeperAt) / (1 - keeperAt);
        const offset =
          strand.sign * (open * (width / 2 + 0.01) + 0.5 * after * after);
        const layer = strand.sign * (thickness / 2 + 0.006) * (1 - open);
        // The fold at the ring closes the two layers together.
        const fold = smooth(s / 0.08);
        centre
          .copy(point)
          .addScaledVector(side, offset)
          .addScaledVector(normal, layer * fold + 0.01);
        const half = width / 2,
          h = thickness / 2;
        const fl = corner(i, 0, -half, h),
          fr = corner(i, 1, half, h),
          br = corner(i, 3, half, -h),
          bl = corner(i, 2, -half, -h);
        ep.setXYZ(i * 4, ...fl);
        ep.setXYZ(i * 4 + 1, ...bl);
        ep.setXYZ(i * 4 + 2, ...fr);
        ep.setXYZ(i * 4 + 3, ...br);
        if (i === samples - 1) {
          const cap = samples * 4;
          ep.setXYZ(cap, ...fl);
          ep.setXYZ(cap + 1, ...fr);
          ep.setXYZ(cap + 2, ...br);
          ep.setXYZ(cap + 3, ...bl);
        }
      }
      fp.needsUpdate = ep.needsUpdate = true;
      strand.faces.computeVertexNormals();
      strand.edges.computeVertexNormals();
    }
    // Hardware follows the strand frame.
    const place = (object: T.Object3D, s: number, lift = 0) => {
      frame(s);
      basis.makeBasis(side, tangent, normal);
      object.quaternion.setFromRotationMatrix(basis);
      object.position.copy(point).addScaledVector(normal, lift);
    };
    place(keeper, keeperAt - 0.035, 0.01);
    place(ring, 0.022);
  }

  function step(dt: number, world: T.Matrix4) {
    inverse.copy(world).invert();
    anchorWorld.copy(o.anchor).applyMatrix4(world);
    if (!seeded) {
      for (let i = 0; i < count; i++) {
        pos[i].copy(seedPoints[i]).applyMatrix4(world);
        prev[i].copy(pos[i]);
      }
      anchorLast.copy(anchorWorld);
      seeded = true;
    }
    let speed = 0;
    if (dt > 0) {
      const substeps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / substeps;
      // Air drag plus internal friction of leather.
      const keep = Math.exp(-2.4 * h);
      for (let k = 1; k <= substeps; k++) {
        hinge.lerpVectors(anchorLast, anchorWorld, k / substeps);
        for (let i = 1; i < count; i++) {
          velocity
            .subVectors(pos[i], prev[i])
            .multiplyScalar(keep)
            .addScaledVector(push[i], h);
          prev[i].copy(pos[i]);
          pos[i].add(velocity).addScaledVector(gravity, h * h);
        }
        pos[0].copy(hinge);
        prev[0].copy(hinge);
        for (let it = 0; it < 10; it++) {
          for (let i = 0; i < count - 1; i++) {
            const a = pos[i],
              b = pos[i + 1];
            delta.subVectors(b, a);
            const d = delta.length() || 1e-6;
            const wa = i === 0 ? 0 : 0.5,
              wb = i === 0 ? 1 : 0.5;
            delta.multiplyScalar((d - segment) / d);
            a.addScaledVector(delta, wa);
            b.addScaledVector(delta, -wb);
          }
          // Bending stiffness: leather resists folding but still drapes.
          for (let i = 0; i < count - 2; i++) {
            const a = pos[i],
              c = pos[i + 2];
            delta.subVectors(c, a);
            const d = delta.length() || 1e-6;
            const rest = 2 * segment * 0.985;
            if (d >= rest) continue;
            const wa = i === 0 ? 0 : 0.5,
              wc = i === 0 ? 1 : 0.5;
            delta.multiplyScalar(((d - rest) / d) * 0.16);
            a.addScaledVector(delta, wa);
            c.addScaledVector(delta, -wc);
          }
          for (let i = 1; i < count; i++) {
            local.copy(pos[i]).applyMatrix4(inverse);
            if (o.collide(local, radius)) {
              pos[i].copy(local.applyMatrix4(world));
              // Leather on leather: kill part of the sliding motion.
              if (it === 9) prev[i].lerp(pos[i], 0.18);
            }
          }
        }
        for (let i = 1; i < count; i++) {
          push[i].set(0, 0, 0);
          speed = Math.max(speed, pos[i].distanceTo(prev[i]) / h);
        }
      }
    }
    anchorLast.copy(anchorWorld);
    rebuild();
    return speed;
  }

  /** Lets the cursor brush the strand; positions and velocity in world cm. */
  function brush(at: T.Vector3, move: T.Vector3, reach: number) {
    for (let i = 2; i < count; i++) {
      const dx = pos[i].x - at.x,
        dy = pos[i].y - at.y;
      const falloff = Math.exp(-(dx * dx + dy * dy) / (reach * reach));
      if (falloff > 0.02) push[i].addScaledVector(move, falloff * 0.5);
    }
  }

  function settle(world: T.Matrix4, seconds = 1.6) {
    for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60, world);
  }

  return { group, step, settle, brush };
}
