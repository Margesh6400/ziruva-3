// Run with node scripts/larc-grain.mjs to regenerate the seamless leather maps.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
const output = new URL("../public/models/l-arc/", import.meta.url);
await mkdir(output, { recursive: true });
const size = 1024;
let seed = 732;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lattice = Float32Array.from({ length: size * size }, random);
const wrap = (i, n) => ((i % n) + n) % n;
const index = (x, y) => wrap(x, size) + wrap(y, size) * size;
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
// The two nearest cells give the centre of a grain and its boundary.
function grain(x, y, n, m) {
  x *= n;
  y *= m;
  let d = 5,
    e = 5;
  for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      const a = wrap(i, n) + size * wrap(j, m);
      const r =
        (x - i - 0.04 - 0.92 * lattice[a]) ** 2 +
        (y - j - 0.04 - 0.92 * lattice[a + 400]) ** 2;
      if (r < d) {
        e = d;
        d = r;
      } else if (r < e) e = r;
    }
  }
  return (
    0.58 * (1 - Math.exp(-7 * (Math.sqrt(e) - Math.sqrt(d)))) +
    0.42 * Math.exp(-2.4 * d)
  );
}
const height = new Float32Array(size * size);
const normal = new Uint8ClampedArray(size * size * 3),
  rough = normal.slice(),
  dye = normal.slice();
const pores = new Float32Array(size * size);
// Pinprick pores vary in depth and width, with a slightly elongated profile.
for (let i = 0; i < 21500; i++) {
  const x = random() * size,
    y = random() * size,
    depth = 0.12 + 0.49 * random(),
    r = 0.48 + 0.86 * random();
  for (let j = Math.floor(y) - 2; j <= y + 2; j++)
    for (let k = Math.floor(x) - 2; k <= x + 2; k++) {
      pores[index(k, j)] +=
        depth * Math.exp(-((k - x) ** 2 + 1.6 * (j - y) ** 2) / (r * r));
    }
}
for (let j = 0; j < size; j++)
  for (let i = 0; i < size; i++) {
    const x = i / size,
      y = j / size,
      k = j * size + i;
    const u =
      x +
      0.015 * noise(x, y, 9) +
      0.003 * noise(x, y, 51) +
      0.0016 * noise(x, y, 147);
    const v =
      y +
      0.021 * noise(y, x, 7) +
      0.003 * noise(y, x, 48) +
      0.0015 * noise(y, x, 122);
    const pebble = grain(u, v, 53, 72) - 0.58;
    const fine = grain(u + 0.004 * noise(x, y, 43), v, 138, 156) - 0.58;
    const creases = Math.pow(1 - grain(u, v, 19, 28), 4);
    const fleck = random() - 0.5,
      blush = noise(x, y, 8) - 0.5,
      mottling = noise(x, y, 31) - 0.5;
    const relief =
      pebble * (0.8 + 0.46 * mottling) +
      0.32 * fine -
      0.32 * creases -
      0.48 * pores[k];
    // Smooth semi-aniline calf: a fine, low relief grain without suede-like fleck.
    height[k] =
      relief + 0.04 * fleck + 0.22 * mottling + 0.07 * noise(x, y, 225);
    const color =
      236 +
      9 * blush +
      8 * mottling +
      14 * relief +
      3 * fleck -
      7 * pores[k];
    dye.set([color + 3 * blush, color, color - 6 * blush], k * 3);
    rough.fill(
      176 - 30 * blush - 26 * mottling - 42 * relief + 7 * fleck,
      3 * k,
      3 * k + 3,
    );
  }
const at = (x, y) => height[index(x, y)];
for (let j = 0; j < size; j++)
  for (let i = 0; i < size; i++) {
    const x = (at(i - 1, j) - at(i + 1, j)) * 1.13,
      y = (at(i, j + 1) - at(i, j - 1)) * 1.13;
    const s = 127 / Math.hypot(x, y, 1);
    normal.set([128 + x * s, 128 + y * s, 128 + s], 3 * (j * size + i));
  }
for (const [name, pixels] of Object.entries({ normal, rough, dye })) {
  const bytes = await sharp(Buffer.from(pixels), {
    raw: { width: size, height: size, channels: 3 },
  })
    .webp({ quality: name === "normal" ? 96 : 91, smartSubsample: true })
    .toBuffer();
  await writeFile(new URL(name + ".webp", output), bytes);
}
