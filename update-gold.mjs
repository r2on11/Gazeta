import fs from "node:fs";

const FILE = "gold.json";
const get = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw new Error(u + " " + r.status);
  return r.json();
};

const [g, fx] = await Promise.all([
  get("https://api.gold-api.com/price/XAU"),
  get("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json")
]);

const eurOz = g.price * fx.usd.eur;

let points = [];
try { points = JSON.parse(fs.readFileSync(FILE, "utf8")).points || []; } catch {}

const now = Date.now();
points.push({ t: now, v: Math.round(eurOz * 100) / 100 });
points = points.filter((p) => now - p.t < 8 * 864e5);

fs.writeFileSync(FILE, JSON.stringify({ updated: now, points }));
console.log("EUR/oz:", eurOz.toFixed(2), "points:", points.length);
