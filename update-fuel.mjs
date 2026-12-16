import fs from "node:fs";

const FILE = "derivatet.json";

const r = await fetch("https://naftasot.com/", {
  headers: { "User-Agent": "Mozilla/5.0 (GazetaShqip fuel updater)" }
});
if (!r.ok) throw new Error("HTTP " + r.status);

const html = await r.text();
const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const num = (s) => (s ? parseFloat(s.replace(",", ".")) : null);

/* Korrigjimi i çmimit (në euro): zbritet nga çmimi i burimit */
const ADJ = { nafta: 0.05, dizelPremium: 0.04 };
const adj = (v, k) => (typeof v === "number" && !Number.isNaN(v)
  ? Math.round((v - (ADJ[k] || 0)) * 100) / 100
  : v);

/* Së pari nga meta description: "nafta (dizel) 1,66 €, benzina 1,34 €, gazi (LPG) 0,85 €" */
const meta = html.match(/nafta \(dizel\)\s*([\d.,]+)\s*€,\s*benzina\s*([\d.,]+)\s*€,\s*gazi \(LPG\)\s*([\d.,]+)\s*€/i);
const pick = (re) => { const m = text.match(re); return m ? num(m[1]) : null; };

const raw = {
  nafta: meta ? num(meta[1]) : pick(/Nafta \(dizel\):?\s*([\d.,]+)\s*€/i),
  benzina: meta ? num(meta[2]) : pick(/Benzina:?\s*([\d.,]+)\s*€/i),
  gazi: meta ? num(meta[3]) : pick(/Gazi \(LPG\):?\s*([\d.,]+)\s*€/i),
  dizelPremium: pick(/Dizel Premium:?\s*([\d.,]+)\s*€/i),
  benzinePremium: pick(/Benzinë Premium:?\s*([\d.,]+)\s*€/i)
};

const cur = {
  ...raw,
  nafta: adj(raw.nafta, "nafta"),
  dizelPremium: adj(raw.dizelPremium, "dizelPremium")
};

/* Mos e prek skedarin nëse faqja ka ndryshuar format */
const ok = (v) => typeof v === "number" && v > 0.5 && v < 5;
if (!ok(cur.nafta) || !ok(cur.benzina)) {
  throw new Error("Nuk u lexuan çmimet: " + JSON.stringify(cur));
}

let prev = {};
try { prev = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}

const day = new Date().toISOString().slice(0, 10);
const history = (prev.history || []).filter((h) => h.d !== day);
history.push({ d: day, nafta: cur.nafta, benzina: cur.benzina });

const out = {
  updated: Date.now(),
  source: "naftasot.com",
  ...cur,
  history: history.slice(-30)
};

fs.writeFileSync(FILE, JSON.stringify(out));
console.log("OK", JSON.stringify(cur));
