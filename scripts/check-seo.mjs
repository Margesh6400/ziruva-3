// Run after npm run build to verify the HTML and feeds served without JavaScript.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (file) => readFileSync(".next/server/app/" + file, "utf8");
const feed = read("products.jsonl.body").trim().split("\n").map(line => JSON.parse(line));
const sitemap = read("sitemap.xml.body");
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
const home = read("index.html");
const guide = read("llms.txt.body");
const titles = new Set();
assert(feed.length > 0);
assert.equal(new Set(feed.map(row => row.item_id)).size, feed.length);
assert.equal(urls.length, new Set(urls).size);
assert.equal(urls.filter(url => url.includes("/product/")).length, feed.length);
assert.match(read("checkout.html"), /name="robots" content="noindex/);
assert.match(read("robots.txt.body"), /User-Agent: OAI-SearchBot/);
assert.match(home, /href="https:\/\/www.instagram.com\/ziruva.uk\/"/);
for (const url of urls) {
  const { pathname, hash } = new URL(url);
  assert(!hash && pathname !== "/checkout");
  const html = pathname === "/" ? home : read(pathname.slice(1) + ".html");
  const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
  assert.deepEqual(canonicals.map(match => new URL(match[1]).href), [url]);
  const title = html.match(/<title>(.*?)<\/title>/)?.[1];
  assert(title && !titles.has(title), url);
  titles.add(title);
  assert.equal(new URL(html.match(/property="og:url" content="([^"]+)"/)[1]).href, url);
  const nodes = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
    .flatMap(match => {
      const data = JSON.parse(match[1]);
      return data["@graph"] ?? [data];
    });
  const products = nodes.filter(node => node["@type"] === "Product");
  const row = feed.find(entry => entry.url === url);
  assert.equal(products.length, row ? 1 : 0, url);
  if (!row) continue;
  const [product] = products;
  assert.equal(product.url, row.url);
  assert.equal(product.image, row.image_url);
  assert.equal(row.price, product.offers.price + " GBP");
  assert(existsSync("public" + new URL(row.image_url).pathname), row.image_url);
  assert(sitemap.includes(row.image_url) && guide.includes(url), url);
  assert(home.includes(`href="${pathname}"`), pathname);
  assert(read("collection.html").includes(`href="${pathname}"`), pathname);
}
console.log(`Verified ${urls.length} pages and ${feed.length} catalogue records.`);
