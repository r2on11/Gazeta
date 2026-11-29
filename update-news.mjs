import fs from "node:fs";

const FEEDS = {
  kosova: [
    { name: "Telegrafi", url: "https://telegrafi.com/feed/" },
    { name: "Gazeta Express", url: "https://www.gazetaexpress.com/feed/" }
  ],
  shqiperia: [
    { name: "Top Channel", url: "https://top-channel.tv/feed/" },
    { name: "BalkanWeb", url: "https://www.balkanweb.com/feed/" }
  ]
};

const TREND_RULES = {
  politike: {
    label: "Politikë",
    words: ["qeveri", "kuvend", "parlament", "kryeminist", "president", "minist", "zgjedhj", "partia", "opozit", "ligj", "dialog", "be", "bruksel", "ambasad", "komision", "vot", "kandidat", "kryetar", "bashki", "diplomac"]
  },
  ekonomi: {
    label: "Ekonomi",
    words: ["ekonom", "biznes", "euro", "lek", "bank", "çmim", "pag", "taks", "tatim", "buxhet", "investim", "treg", "energji", "import", "eksport", "kompani", "punësim", "inflacion", "financ"]
  },
  kronike: {
    label: "Kronikë & Shoqëri",
    words: ["polici", "prokuror", "gjykat", "arrest", "aksident", "vdiq", "plagos", "hetim", "krim", "burg", "shëndet", "spital", "shkoll", "mot", "temperatur", "komun", "qytet"]
  }
};

function decodeEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'");
}

function stripTags(html) {
  return decodeEntities(String(html || "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeHtml(html) {
  return decodeEntities(String(html || ""))
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

function extractImage(block, bodyHtml) {
  const mediaMatch = block.match(/<(?:media:content|media:thumbnail|enclosure)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch && /^https?:\/\//i.test(mediaMatch[1])) return mediaMatch[1];

  const imgMatch = String(bodyHtml || "").match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && /^https?:\/\//i.test(imgMatch[1])) return imgMatch[1];

  return "";
}

function detectTrend(text) {
  const lower = String(text || "").toLowerCase();
  for (const [key, rule] of Object.entries(TREND_RULES)) {
    if (rule.words.some((w) => lower.includes(w))) {
      return { key, label: rule.label };
    }
  }
  return { key: "tjera", label: "Aktualitet" };
}

function parseRssItems(xml, sourceName) {
  const blocks = String(xml || "").match(/<item\b[\s\S]*?<\/item>/gi) || [];
  return blocks.map((block) => {
    const rawTitle = extractTag(block, "title");
    const rawLink = stripTags(extractTag(block, "link")) || stripTags(extractTag(block, "guid"));
    const rawPubDate = stripTags(extractTag(block, "pubDate"));
    const rawDesc = extractTag(block, "description");
    const rawEncoded = extractTag(block, "content:encoded");
    const bodySource = rawEncoded || rawDesc;

    const title = stripTags(rawTitle);
    const excerpt = stripTags(rawDesc || bodySource);
    const ts = rawPubDate ? new Date(rawPubDate).getTime() : 0;
    const trend = detectTrend(`${title} ${excerpt}`);

    return {
      title,
      link: rawLink,
      ts: Number.isFinite(ts) ? ts : 0,
      pubDate: rawPubDate,
      source: sourceName,
      image: extractImage(block, bodySource),
      excerpt,
      fullHtml: sanitizeHtml(bodySource),
      trendKey: trend.key,
      trendLabel: trend.label
    };
  });
}

async function fetchSource(src) {
  try {
    const res = await fetch(src.url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GazetaShqipBot/1.0)",
        "Accept": "application/rss+xml, application/xml, text/xml, */*"
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    return parseRssItems(xml, src.name);
  } catch (err) {
    console.warn(`[WARN] ${src.name} (${src.url}): ${err.message}`);
    return [];
  }
}

const now = Date.now();
const maxAgeMs = 24 * 60 * 60 * 1000; // 24 orë max
const cutoff = now - maxAgeMs;

const result = {
  updatedAt: new Date(now).toISOString(),
  kosova: [],
  shqiperia: []
};

for (const [category, sources] of Object.entries(FEEDS)) {
  const lists = await Promise.all(sources.map(fetchSource));
  const seen = new Set();

  result[category] = lists
    .flat()
    .filter((item) => {
      if (!item.title || !item.link || seen.has(item.link)) return false;
      // Mbaj vetëm lajmet brenda 24 orëve të fundit (dhe jo me datë në të ardhmen larg)
      if (!item.ts || item.ts < cutoff || item.ts > now + 5 * 60 * 1000) return false;
      seen.add(item.link);
      return true;
    })
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 60);
}

fs.writeFileSync("lajmet.json", JSON.stringify(result, null, 2), "utf8");
console.log("U përditësua lajmet.json. Kosova:", result.kosova.length, "| Shqipëria:", result.shqiperia.length);
