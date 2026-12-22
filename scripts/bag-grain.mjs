// Run with node scripts/bag-grain.mjs to regenerate the seamless leather maps
// shared by the La Peau (croc), La Douce and La Lune (saffiano) models.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const size = 1024;
let seed = 911;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lattice = Float32Array.from({ length: size * size }, random);
const wrap = (i, n) => ((i % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y, n) {
  x *= n;
  y *= n;
  const a = Math.floor(x),
    b = Math.floor(y),
    u = smooth(x - a),
    v = smooth(y - b);
  const p = (i, j) => lattice[wrap(i, n) + size * wrap(j, n)];
  return (
    ((1 - u) * p(a, b) + u * p(a + 1, b)) * (1 - v) +
    ((1 - u) * p(a, b + 1) + u * p(a + 1, b + 1)) * v
  );
}


// Rows and cells for the croc scale layout; both wrap at the tile edge.
const rows = [];
for (let y = 0; y < size; ) {
  const h = Math.min(size - y, 40 + Math.floor(random() * 46));
  const cells = [];
  let x = Math.floor(random() * 60);
  const start = x;
  while (x < start + size) {
    const w = Math.min(start + size - x, 38 + Math.floor(random() * 62));
    cells.push({ left: x % size, w, tilt: random() - 0.5 });
    x += w;
  }
  rows.push({ top: y, h, cells });
  y += h;
}
if (rows.at(-1).h < 30) {
  const last = rows.pop();
  rows.at(-1).h += last.h;
}
const rowAt = (y) => rows.find((r) => y >= r.top && y < r.top + r.h) ?? rows[0];
const cellAt = (r, x) =>
  r.cells.find((c) => wrap(x - c.left, size) < c.w) ?? r.cells[0];

// Croc: squarish scales from a cellular pattern measured with an L4 norm, so
// the cells read as rounded tiles separated by deep, narrow grooves.
function scales(x, y, n, m) {
  x *= n;
  y *= m;
  let d = 9,
    e = 9;
  for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++)
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      const a = wrap(i, n) + size * wrap(j, m);
      const dx = x - i - 0.2 - 0.6 * lattice[a],
        dy = y - j - 0.2 - 0.6 * lattice[a + 517];
      const r = Math.sqrt(Math.sqrt(dx ** 4 + dy ** 4));
      if (r < d) {
        e = d;
        d = r;
      } else if (r < e) e = r;
    }
  return { edge: e - d, centre: d };
}

function build(kind) {
  const height = new Float32Array(size * size);
  const rough = new Uint8ClampedArray(size * size * 3),
    dye = rough.slice(),
    normal = rough.slice();
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = i / size,
        y = j / size,
        k = j * size + i;
      const mottle = noise(x, y, 9) - 0.5,
        fine = noise(x, y, 181) - 0.5;
      let h, c, r, r0 = 0;
      if (kind === "croc") {
        // Belly-cut croc: rows of rectangular scales of varying width, with
        // wavy edges, domed tops and deep grooves between them.
        const wx = i + 30 * (noise(x, y, 5) - 0.5) + 12 * (noise(x, y, 17) - 0.5) + 3 * (noise(x, y, 61) - 0.5);
        const wy = j + 26 * (noise(y, x, 6) - 0.5) + 11 * (noise(y, x, 19) - 0.5) + 3 * (noise(y, x, 57) - 0.5);
        const yy = ((wy % size) + size) % size;
        const r = rowAt(Math.floor(yy));
        const cell = cellAt(r, wrap(Math.floor(wx), size));
        const dy = Math.max(0.01, Math.min(yy - r.top, r.top + r.h - yy));
        const dx = Math.max(0.01, Math.min(
          wrap(wx - cell.left, size),
          wrap(cell.left + cell.w - wx, size),
        ));
        const dd = 1 / Math.pow(dx ** -4 + dy ** -4, 0.25);
        const groove = smooth(Math.min(1, dd / 5.5));
        const dome = Math.sqrt(Math.min(1, dd / (0.5 * Math.min(cell.w, r.h))));
        h = groove * (0.4 + 0.6 * dome) + 0.03 * fine + 0.05 * mottle + 0.04 * cell.tilt;
        c = 120 + 130 * groove * (0.7 + 0.3 * dome) + 8 * mottle;
        r0 = 150 - 95 * groove * (0.6 + 0.4 * dome) + 15 * mottle;
      } else {
        // Saffiano: two families of fine diagonal ridges pressed into the grain.
        const n1 = 150,
          n2 = 146;
        const a = Math.abs(((x + y) * n1 + 0.35 * noise(x, y, 37)) % 1 - 0.5) * 2;
        const b = Math.abs(((x - y + 1) * n2 + 0.35 * noise(y, x, 41)) % 1 - 0.5) * 2;
        const ridge = Math.max(a, b) ** 3;
        const press = 0.55 + 0.45 * noise(x, y, 23);
        h = ridge * press * 0.7 + 0.1 * fine + 0.18 * mottle;
        c = 236 + 9 * mottle - 6 * ridge * press + 3 * fine;
        r = 150 + 30 * ridge - 18 * mottle;
      }
      height[k] = h;
      dye.set([c + 2 * mottle, c, c - 3 * mottle], k * 3);
      rough.fill(kind === "croc" ? r0 : r, 3 * k, 3 * k + 3);
    }
  const at = (x, y) => height[wrap(x, size) + wrap(y, size) * size];
  const strength = kind === "croc" ? 3.2 : 1.1;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (at(i - 1, j) - at(i + 1, j)) * strength,
        y = (at(i, j + 1) - at(i, j - 1)) * strength;
      const s = 127 / Math.hypot(x, y, 1);
      normal.set([128 + x * s, 128 + y * s, 128 + s], 3 * (j * size + i));
    }
  return { normal, rough, dye };
}

const output = new URL("../public/models/grain/", import.meta.url);
await mkdir(output, { recursive: true });
for (const kind of ["croc", "saffiano"]) {
  for (const [name, pixels] of Object.entries(build(kind))) {
    const bytes = await sharp(Buffer.from(pixels), {
      raw: { width: size, height: size, channels: 3 },
    })
      .webp({ quality: name === "normal" ? 95 : 90, smartSubsample: true })
      .toBuffer();
    await writeFile(new URL(`${kind}-${name}.webp`, output), bytes);
  }
}
