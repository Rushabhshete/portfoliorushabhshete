// Generates public/earth-points.bin — a compact particle map of the Earth.
//
//   npm i -D world-atlas topojson-client
//   node scripts/gen-earth-points.mjs
//
// Sources (Natural Earth, public domain):
//   * world-atlas land-50m  -> continents + coastline
//   * ne_10m_admin_0_countries_ind (India point-of-view file) -> India fill + border
//
// Binary layout (little endian):
//   Uint32[5]  counts: ocean, land, coast, indiaFill, indiaBorder
//   Int16[2*n] (lon*100, lat*100) for every particle, classes stored back to back.
// Each class is shuffled, so taking the first X% of a class gives an even thinning.

import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { feature } = require("topojson-client");
const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, "../public/earth-points.bin");
const CACHE = resolve(here, "../.cache/india.geojson");
const INDIA_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries_ind.geojson";

// ---------- tunables ----------
const OCEAN_FIBONACCI = 5200;      // faint ocean dots
const LAND_FIBONACCI = 36000;      // candidate points for world land (≈29% survive)
const COAST_STEP = 0.6;            // degrees between coastline particles (world)
const COAST_STEP_ASIA = 0.28;      // ...inside the South/South-East Asia focus box
const FOCUS_BOX = { lon: [55, 112], lat: [-6, 46] };
const INDIA_FILL_SPACING = 0.38;   // degrees between India fill particles
const INDIA_BORDER_STEP = 0.16;    // degrees between India border particles
// ------------------------------

const RAD = Math.PI / 180;
const mulberry32 = (a) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rand = mulberry32(20260412);

const polygonsOf = (geo) => {
  if (!geo) return [];
  if (geo.type === "FeatureCollection") return geo.features.flatMap((f) => polygonsOf(f));
  if (geo.type === "Feature") return polygonsOf(geo.geometry);
  if (geo.type === "GeometryCollection") return geo.geometries.flatMap((g) => polygonsOf(g));
  if (geo.type === "Polygon") return [geo.coordinates];
  if (geo.type === "MultiPolygon") return geo.coordinates;
  return [];
};

// ---------- land raster (0.1° per pixel) ----------
const W = 3600, H = 1800;
const landTopo = JSON.parse(readFileSync(require.resolve("world-atlas/land-50m.json"), "utf8"));
const landPolys = polygonsOf(feature(landTopo, landTopo.objects.land));
const landMask = new Uint8Array(W * H);

for (const rings of landPolys) {
  let minY = Infinity, maxY = -Infinity;
  for (const ring of rings) for (const p of ring) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const r0 = Math.max(0, Math.floor(((90 - maxY) / 180) * H));
  const r1 = Math.min(H - 1, Math.ceil(((90 - minY) / 180) * H));
  for (let row = r0; row <= r1; row++) {
    const lat = 90 - ((row + 0.5) / H) * 180;
    const xs = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
        if (y1 > lat !== y2 > lat) xs.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil(((xs[k] + 180) / 360) * W - 0.5));
      const c1 = Math.min(W - 1, Math.floor(((xs[k + 1] + 180) / 360) * W - 0.5));
      for (let c = c0; c <= c1; c++) landMask[row * W + c] = 1;
    }
  }
}
const isLand = (lon, lat) => {
  const x = Math.min(W - 1, Math.max(0, Math.floor(((lon + 180) / 360) * W)));
  const y = Math.min(H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * H)));
  return landMask[y * W + x] === 1;
};

// ---------- India (India point-of-view borders) ----------
if (!existsSync(CACHE)) {
  console.log("Downloading India boundary (13 MB, one time)...");
  const all = await (await fetch(INDIA_URL)).json();
  const india = all.features.find((f) => f.properties.ADMIN === "India");
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(india));
}
const indiaPolys = polygonsOf(JSON.parse(readFileSync(CACHE, "utf8")));
const indiaBoxes = indiaPolys.map((rings) => {
  let a = 999, b = -999, c = 999, d = -999;
  for (const p of rings[0]) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
  return [a, b, c, d];
});
const inIndia = (lon, lat) => {
  for (let p = 0; p < indiaPolys.length; p++) {
    const [a, b, c, d] = indiaBoxes[p];
    if (lon < a || lon > b || lat < c || lat > d) continue;
    let inside = false;
    for (const ring of indiaPolys[p]) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    if (inside) return true;
  }
  return false;
};

// ---------- ring resampling ----------
function resampleRing(ring, stepAt, emit) {
  let acc = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
    const cut =
      (Math.abs(x1) >= 179.99 && Math.abs(x2) >= 179.99) ||
      (y1 <= -89.99 && y2 <= -89.99) ||
      Math.abs(x2 - x1) > 180;
    if (cut) { acc = 0; continue; }
    const dx = (x2 - x1) * Math.cos(((y1 + y2) / 2) * RAD), dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len === 0) continue;
    const s = stepAt((x1 + x2) / 2, (y1 + y2) / 2);
    let pos = 0;
    while (acc + (len - pos) >= s) {
      pos += s - acc; acc = 0;
      const t = pos / len;
      emit(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
    }
    acc += len - pos;
  }
}

// ---------- build classes ----------
const ocean = [], land = [], coast = [], indiaFill = [], indiaBorder = [];

const fib = (n, offset, cb) => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + offset)) / n;
    const lat = Math.asin(y) / RAD;
    let lon = (((i * golden) / RAD) % 360);
    lon = ((lon + 540) % 360) - 180;
    cb(lon, lat);
  }
};

fib(OCEAN_FIBONACCI, 0.5, (lon, lat) => { if (!isLand(lon, lat) && Math.abs(lat) < 86) ocean.push([lon, lat]); });
fib(LAND_FIBONACCI, 0.5, (lon, lat) => {
  if (!isLand(lon, lat)) return;
  if (lat > 5 && lat < 38 && lon > 67 && lon < 98 && inIndia(lon, lat)) return; // dense layer handles India
  land.push([lon, lat]);
});

// India border first (so we can keep the world coast away from it)
const borderHash = new Map();
const hkey = (lon, lat) => `${Math.floor(lon / 0.25)},${Math.floor(lat / 0.25)}`;
for (const rings of indiaPolys) for (const ring of rings) {
  resampleRing(ring, () => INDIA_BORDER_STEP, (lon, lat) => {
    indiaBorder.push([lon, lat]);
    const k = hkey(lon, lat);
    if (!borderHash.has(k)) borderHash.set(k, []);
    borderHash.get(k).push([lon, lat]);
  });
}
const nearBorder = (lon, lat, r) => {
  const cx = Math.floor(lon / 0.25), cy = Math.floor(lat / 0.25);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const arr = borderHash.get(`${cx + dx},${cy + dy}`);
    if (arr) for (const [x, y] of arr) if (Math.hypot(x - lon, y - lat) < r) return true;
  }
  return false;
};

const inFocus = (lon, lat) =>
  lon > FOCUS_BOX.lon[0] && lon < FOCUS_BOX.lon[1] && lat > FOCUS_BOX.lat[0] && lat < FOCUS_BOX.lat[1];
for (const rings of landPolys) for (const ring of rings) {
  resampleRing(ring, (lon, lat) => (inFocus(lon, lat) ? COAST_STEP_ASIA : COAST_STEP), (lon, lat) => {
    if (nearBorder(lon, lat, 0.24)) return;
    coast.push([lon, lat]);
  });
}

// India fill: staggered lattice, equal ground spacing, light jitter
const rowStep = INDIA_FILL_SPACING * 0.866;
let rowIndex = 0;
for (let lat = 6.5; lat <= 37.2; lat += rowStep, rowIndex++) {
  const lonStep = INDIA_FILL_SPACING / Math.cos(lat * RAD);
  for (let lon = 67.8 + (rowIndex % 2 ? lonStep / 2 : 0); lon <= 97.6; lon += lonStep) {
    const jl = lon + (rand() - 0.5) * 0.1, jt = lat + (rand() - 0.5) * 0.1;
    if (inIndia(jl, jt) && !nearBorder(jl, jt, 0.17)) indiaFill.push([jl, jt]);
  }
}

const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } };
const classes = [ocean, land, coast, indiaFill, indiaBorder];
classes.forEach(shuffle);

const total = classes.reduce((s, c) => s + c.length, 0);
const out = Buffer.alloc(20 + total * 4);
classes.forEach((c, i) => out.writeUInt32LE(c.length, i * 4));
let o = 20;
for (const c of classes) for (const [lon, lat] of c) {
  out.writeInt16LE(Math.round(lon * 100), o); out.writeInt16LE(Math.round(lat * 100), o + 2); o += 4;
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, out);
console.log(`ocean ${ocean.length} | land ${land.length} | coast ${coast.length} | india fill ${indiaFill.length} | india border ${indiaBorder.length}`);
console.log(`total ${total} particles -> ${OUT} (${(out.length / 1024).toFixed(1)} KB)`);
