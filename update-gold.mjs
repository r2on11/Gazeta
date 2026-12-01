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

/* EUR/USD intraday nga Yahoo (rifreskohet sa herë që xhirohet Action-i); rezervë: kursi ditor */
async function eurPerUsd() {
  try {
    const j = await get(
      "https://query1.finance.yahoo.com/v8/finance/chart/EURUSD=X?interval=1m&range=1d",
      { "User-Agent": "Mozilla/5.0" }
    );
    const p = j.chart.result[0].meta.regularMarketPrice; /* USD për 1 EUR */
    if (p > 0.5 && p < 2) return { rate: 1 / p, src: "yahoo" };
    throw new Error("vlerë e pazakontë " + p);
  } catch (e) {
    console.log("Yahoo EURUSD dështoi:", e.message, "-> kursi ditor");
    const fx = await get("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json");
    return { rate: fx.usd.eur, src: "daily" };
  }
}

const [g, fx] = await Promise.all([get("https://api.gold-api.com/price/XAU"), eurPerUsd()]);

const eurOz = g.price * fx.rate;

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

fs.writeFileSync(
  FILE,
  JSON.stringify({ updated: now, usd: round2(g.price), eurusd: Math.round((1 / fx.rate) * 1e5) / 1e5, fx: fx.src, points })
);
console.log("EUR/oz:", eurOz.toFixed(2), "| USD/oz:", g.price, "| EURUSD:", (1 / fx.rate).toFixed(4), "(" + fx.src + ")", "| points:", points.length);
