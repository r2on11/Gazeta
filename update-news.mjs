
import fs from "node:fs";

const FEEDS = {
  kosova: [
    { name: "Telegrafi", url: "https://telegrafi.com/feed/" },
    { name: "Gazeta Express", url: "https://www.gazetaexpress.com/feed/" },
    { name: "Insajderi", url: "https://insajderi.org/feed/" },
    { name: "Kallxo", url: "https://kallxo.com/feed/" },
    { name: "Ekonomia Online", url: "https://ekonomiaonline.com/feed/" },
    { name: "Lajmi.net", url: "https://lajmi.net/feed/" }
  ],

  shqiperia: [
    { name: "JAVA", url: "https://javanews.al/feed/" },
    { name: "ABC News", url: "https://www.abcnews.al/feed/" },
    { name: "Euronews Albania", url: "https://euronews.al/feed/" }
  ]
};

const TREND_RULES = {
  sport: {
    label: "Sport",
    words: [
      "futboll", "basketboll", "tenis", "golf",
      "voleyboll", "handboll", "olimpiad", "kupa",
      "ligë", "ligës", "ndeshje", "gol", "gola",
      "fitore", "humbje", "barazim", "kampionat",
      "transferim", "transferimet", "lojtar", "trajner",
      "stadium", "golashënues", "superligë",
      "champions league", "europa league",
      "world cup", "fifa", "uefa", "nba", "nfl", "f1"
    ]
  },

  rajon: {
    label: "Rajon",
    words: [
      "maqedoni", "shqipëri", "serbi", "bosnjë",
      "mal i zi", "kroaci", "slloveni", "bullgari",
      "greqi", "turqi", "ballkan", "ballkanit",
      "beograd", "sarajevë", "zagreb",
      "skopje", "tirana", "podgorica"
    ]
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
  return decodeEntities(
    String(html || "").replace(/<[^>]*>/g, " ")
  )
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
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const re = new RegExp(
    `<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}\\s*>`,
    "i"
  );

  const match = block.match(re);
  return match ? match[1] : "";
}

function extractImage(block, bodyHtml) {
  const mediaMatch = block.match(
    /<(?:media:content|media:thumbnail|enclosure)[^>]+url=["']([^"']+)["']/i
  );

  if (
    mediaMatch &&
    /^https?:\/\//i.test(mediaMatch[1])
  ) {
    return mediaMatch[1];
  }

  const imgMatch = String(bodyHtml || "").match(
    /<img[^>]+src=["']([^"']+)["']/i
  );

  if (
    imgMatch &&
    /^https?:\/\//i.test(imgMatch[1])
  ) {
    return imgMatch[1];
  }

  return "";
}

function matchesSubcategory(item, rule) {
  const text = `${item.title} ${item.excerpt}`.toLowerCase();

  return rule.words.some((word) =>
    text.includes(word.toLowerCase())
  );
}

function parseRssItems(xml, sourceName) {
  const blocks =
    String(xml || "").match(/<item\b[\s\S]*?<\/item>/gi) || [];

  return blocks.map((block) => {
    const rawTitle = extractTag(block, "title");

    const rawLink =
      stripTags(extractTag(block, "link")) ||
      stripTags(extractTag(block, "guid"));

    const rawPubDate = stripTags(
      extractTag(block, "pubDate")
    );

    const rawDesc = extractTag(block, "description");
    const rawEncoded = extractTag(block, "content:encoded");

    const bodySource = rawEncoded || rawDesc;

    const title = stripTags(rawTitle);
    const excerpt = stripTags(rawDesc || bodySource);

    const ts = rawPubDate
      ? new Date(rawPubDate).getTime()
      : 0;

    return {
      title,
      link: rawLink,
      ts: Number.isFinite(ts) ? ts : 0,
      pubDate: rawPubDate,
      source: sourceName,
      image: extractImage(block, bodySource),
      excerpt,
      fullHtml: sanitizeHtml(bodySource)
    };
  });
}

async function fetchSource(src) {
  try {
    const res = await fetch(src.url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GazetaShqipBot/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml, */*"
      },
      signal: AbortSignal.timeout(12000)
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const xml = await res.text();

    // Kontrollon nëse serveri ktheu RSS dhe jo HTML challenge
    if (
      /<html[\s>]/i.test(xml) &&
      !/<rss[\s>]/i.test(xml)
    ) {
      throw new Error("Serveri ktheu HTML, jo RSS");
    }

    const items = parseRssItems(xml, src.name);

    if (!items.length) {
      throw new Error("Nuk u gjetën artikuj RSS");
    }

    console.log(`[OK] ${src.name}: ${items.length} artikuj`);

    return items;

  } catch (err) {
    console.warn(
      `[WARN] ${src.name} (${src.url}): ${err.message}`
    );

    return [];
  }
}

// Përditësimi i lajmeve
const now = Date.now();
const maxAgeMs = 24 * 60 * 60 * 1000;
const cutoff = now - maxAgeMs;

const result = {
  updatedAt: new Date(now).toISOString(),
  kosova: [],
  shqiperia: [],
  sport: [],
  rajon: []
};

// Leximi i burimeve kryesore
for (const [category, sources] of Object.entries(FEEDS)) {
  const lists = await Promise.all(
    sources.map(fetchSource)
  );

  const seen = new Set();

  result[category] = lists
    .flat()
    .filter((item) => {
      if (!item.title || !item.link) return false;
      if (seen.has(item.link)) return false;
      if (!item.ts) return false;
      if (item.ts < cutoff) return false;
      if (item.ts > now + 5 * 60 * 1000) return false;

      seen.add(item.link);
      return true;
    })
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 600);
}

// Bashkimi i lajmeve nga Kosova dhe Shqipëria
const allPrimaryNews = [
  ...result.kosova,
  ...result.shqiperia
];

// Krijimi automatik i nënkategorive
for (const [key, rule] of Object.entries(TREND_RULES)) {
  const seen = new Set();

  result[key] = allPrimaryNews
    .filter((item) => {
      if (!matchesSubcategory(item, rule)) return false;
      if (seen.has(item.link)) return false;

      seen.add(item.link);
      return true;
    })
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 200);
}

// Ruajtja e lajmeve
fs.writeFileSync(
  "lajmet.json",
  JSON.stringify(result, null, 2),
  "utf8"
);

// Raporti përfundimtar
console.log("\n========== GAZETA SHQIP ==========");
console.log("U përditësua lajmet.json");
console.log("Kosova:", result.kosova.length);
console.log("Shqipëria:", result.shqiperia.length);
console.log("Sport:", result.sport.length);
console.log("Rajon:", result.rajon.length);
console.log("==================================\n");
