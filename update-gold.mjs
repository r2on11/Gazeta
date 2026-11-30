import fs from "node:fs";

const FILE = "gold.json";
const get = async (u, headers) => {
  const r = await fetch(u, headers ? { headers } : undefined);
  if (!r.ok) throw new Error(u + " " + r.status);
  return r.json();
};
const round2 = (n) => Math.round(n * 100) / 100;

/* Plotëso 24 orët e fundit nga Yahoo (orare) kur gold.json sapo ka nisur.
   Vlerat shkallëzohen që të përputhen me pikën e parë reale, pa kërcim në grafik. */
async function backfill(points, now) {
  const H = { "User-Agent": "Mozilla/5.0" };
  const y = async (s) => {
    const j = await get(
      "https://query1.finance.yahoo.com/v8/finance/chart/" + s + "?interval=1h&range=5d",
      H
    );
    const c = j.chart.result[0];
    const q = c.indicators.quote[0].close;
    return c.timestamp.map((x, i) => [x * 1000, q[i]]).filter((p) => p[1] != null);
  };
  const [gold, fx] = await Promise.all([y("GC=F"), y("EURUSD=X")]);
  const nearest = (arr, t) => arr.reduce((b, p) => (Math.abs(p[0] - t) < Math.abs(b[0] - t) ? p : b), arr[0]);

  const series = gold.map(([t, p]) => ({ t, v: p / nearest(fx, t)[1] }));
  const first = points[0];
  const ref = series.reduce((b, p) => (Math.abs(p.t - first.t) < Math.abs(b.t - first.t) ? p : b), series[0]);
  const ratio = first.v / ref.v;

  const old = series
    .filter((p) => p.t < first.t - 20 * 60e3 && p.t >= now - 26 * 3600e3)
    .map((p) => ({ t: p.t, v: round2(p.v * ratio) }));

  return old.concat(points);
}

const [g, fx] = await Promise.all([
  get("https://api.gold-api.com/price/XAU"),
  get("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json")
]);

const eurOz = g.price * fx.usd.eur;

let points = [];
try { points = JSON.parse(fs.readFileSync(FILE, "utf8")).points || []; } catch {}

const now = Date.now();
points.push({ t: now, v: round2(eurOz) });
points = points.filter((p) => now - p.t < 8 * 864e5);

if (now - points[0].t < 23 * 3600e3) {
  try {
    points = await backfill(points, now);
    console.log("Backfill OK, points:", points.length);
  } catch (e) {
    console.log("Backfill skipped:", e.message);
  }
}

fs.writeFileSync(FILE, JSON.stringify({ updated: now, points }));
console.log("EUR/oz:", eurOz.toFixed(2), "points:", points.length);
