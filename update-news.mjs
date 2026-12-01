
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

// Nënkategoritë vetëm për Kosovë dhe Shqipëri
const TREND_RULES = {
  politike: {
    label: "Politikë",
    words: [
      "qeveri", "kuvend", "parlament", "kryeminist", "president",
      "minist", "zgjedhj", "partia", "opozit", "ligj", "dialog",
      "bruksel", "ambasad", "komision", "vot", "kandidat",
      "kryetar", "bashki", "diplomac"
    ]
  },

  ekonomi: {
    label: "Ekonomi",
    words: [
      "ekonom", "biznes", "euro", "lek", "bank", "çmim", "pag",
      "taks", "tatim", "buxhet", "investim", "treg", "energji",
      "import", "eksport", "kompani", "punësim", "inflacion", "financ"
    ]
  },

  kronike: {
    label: "Kronikë & Shoqëri",
    words: [
      "polici", "prokuror", "gjykat", "arrest", "aksident", "vdiq",
      "plagos", "hetim", "krim", "burg", "shëndet", "spital",
      "shkoll", "mot", "temperatur", "komun", "qytet"
    ]
  }
};

// Fjalët për kategoritë e veçanta Sport dhe Rajon
const CATEGORY_RULES = {
  sport: {
    words: [
      "futboll", "basketboll", "tenis", "golf", "voleyboll",
      "handboll", "olimpiad", "kupa", "ligë", "ligës",
      "ndeshje", "gol", "gola", "fitore", "humbje",
      "barazim", "kampionat", "transferim", "transferimet",
      "lojtar", "trajner", "stadium", "golashënues",
      "superligë", "champions league", "champions",
      "europa league", "world cup", "fifa", "uefa",
      "nba", "nfl", "f1"
    ]
  },

  rajon: {
    words: [
      "maqedoni", "shqipëri", "serbi", "bosnjë", "bosnje",
      "mal i zi", "kroaci", "slloveni", "sloveni",
      "bullgari", "greqi", "turqi", "ballkan", "ballkanit",
      "beograd", "sarajevë", "zagreb", "skopje",
      "tirana", "podgorica"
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

  if (mediaMatch && /^https?:\/\//i.test(mediaMatch[1])) {
    return mediaMatch[1];
  }

  const imgMatch = String(bodyHtml || "").match(
    /<img[^>]+src=["']([^"']+)["']/i
  );

  if (imgMatch && /^https?:\/\//i.test(imgMatch[1])) {
    return imgMatch[1];
  }

  return "";
}

// Zbulimi i nënkategorisë
function detectTrend(text) {
  const lower = String(text || "").toLowerCase();

  for (const [key, rule] of Object.entries(TREND_RULES)) {
    if (rule.words.some((word) => lower.includes(word.toLowerCase()))) {
      return {
        key,
        label: rule.label
      };
    }
  }

  return {
    key: "tjera",
    label: "Aktualitet"
  };
}

// Kontrolli i Sportit dhe Rajonit
function matchesCategory(item, rule) {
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
const maxAgeMs = 72 * 60 * 60 * 1000; // 72 orë
const cutoff = now - maxAgeMs;

const result = {
  updatedAt: new Date(now).toISOString(),
  kosova: [],
  shqiperia: [],
  sport: [],
  rajon: []
};

// Leximi i lajmeve të mëparshme për të mos humbur artikuj
let previous = {};

try {
  if (fs.existsSync("lajmet.json")) {
    previous = JSON.parse(
      fs.readFileSync("lajmet.json", "utf8")
    );
  }
} catch (err) {
  console.warn("[WARN] Nuk u lexua lajmet.json i vjetër:", err.message);
}

// Bashkimi i lajmeve të reja me ato të ruajtura
for (const [category, sources] of Object.entries(FEEDS)) {
  const lists = await Promise.all(
    sources.map(fetchSource)
  );

  const combined = [
    ...(previous[category] || []),
    ...lists.flat()
  ];

  const seen = new Set();

  result[category] = combined
    .filter((item) => {
      if (!item.title || !item.link) return false;
      if (seen.has(item.link)) return false;
      if (!item.ts) return false;
      if (item.ts < cutoff) return false;
      if (item.ts > now + 5 * 60 * 1000) return false;

      seen.add(item.link);

      // Siguron që artikujt e vjetër kanë nënkategori
      if (!item.trendKey || !item.trendLabel) {
        const trend = detectTrend(
          `${item.title} ${item.excerpt || ""}`
        );

        item.trendKey = trend.key;
        item.trendLabel = trend.label;
      }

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

// Krijimi automatik i kategorive Sport dhe Rajon
for (const key of Object.keys(CATEGORY_RULES)) {
  const rule = CATEGORY_RULES[key];
  const seen = new Set();

  result[key] = allPrimaryNews
    .filter((item) => {
      if (!matchesCategory(item, rule)) return false;
      if (seen.has(item.link)) return false;

      seen.add(item.link);
      return true;
    })
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 600);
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
