import fs from "node:fs";

const FEEDS = {
  kosova: [
    { name: "Telegrafi", url: "https://telegrafi.com/feed/" },
    { name: "Gazeta Express", url: "https://www.gazetaexpress.com/feed/" },
    { name: "Insajderi", url: "https://insajderi.org/feed/" },
    { name: "Radio Evropa e Lirë", url: "https://www.evropaelire.org/rssfeeds" },
    { name: "Nacionale", url: "https://nacionale.com/rss" },
    { name: "KOHA", url: "https://www.koha.net/rss" },
    { name: "Periskopi", url: "https://periskopi.com/feed/" },
    { name: "Kallxo", url: "https://kallxo.com/feed/" },
    { name: "KosovaPress", url: "https://kosovapress.com/feed/" },
    { name: "Ekonomia Online", url: "https://ekonomiaonline.com/feed/" },
    { name: "Zëri", url: "https://zeri.info/feed/" },
    { name: "Kosova Sot", url: "https://kosovasot.info/feed/" },
    { name: "IndeksOnline", url: "https://indeksonline.net/feed/" },
    { name: "Lajmi.net", url: "https://lajmi.net/feed/" },
    { name: "Klan Kosova", url: "https://klankosova.tv/feed/" },
    { name: "RTK Live", url: "https://rtklive.com/feed/" }
  ],

  shqiperia: [
    { name: "Top Channel", url: "https://top-channel.tv/feed/" },
    { name: "BalkanWeb", url: "https://www.balkanweb.com/feed/" },
    { name: "Panorama", url: "https://www.panorama.com.al/feed/" },
    { name: "Gazeta Shqiptare", url: "https://www.gazeta-shqiptare.com/feed/" },
    { name: "News24", url: "https://www.news24.al/feed/" },
    { name: "Ora News", url: "https://www.oranews.tv/feed/" },
    { name: "Euronews Albania", url: "https://euronews.al/feed/" },
    { name: "Report TV", url: "https://www.report-tv.al/feed/" },
    { name: "ABC News", url: "https://www.abcnews.al/feed/" },
    { name: "FaxNews", url: "https://faxnews.al/feed/" },
    { name: "Kohavision", url: "https://kohavision.al/feed/" },
    { name: "Scan TV", url: "https://www.scantv.al/feed/" },
    { name: "A2 CNN", url: "https://www.a2news.com/feed/" },
    { name: "Shqiptarja.com", url: "https://shqiptarja.com/feed/" },
    { name: "Gazeta TemA", url: "https://gazetatema.net/feed/" },
    { name: "Politiko", url: "https://politiko.al/feed/" }
  ],

  sport: [
    { name: "Telegrafi Sport", url: "https://telegrafi.com/sport/feed/" },
    { name: "Gazeta Express Sport", url: "https://www.gazetaexpress.com/sport/feed/" },
    { name: "Koha Sport", url: "https://www.koha.net/sport/rss" },
    { name: "Insajderi Sport", url: "https://insajderi.org/sport/feed/" },
    { name: "Top Channel Sport", url: "https://top-channel.tv/sport/feed/" },
    { name: "BalkanWeb Sport", url: "https://www.balkanweb.com/sport/feed/" },
    { name: "Lajme.mk Sport", url: "https://lajme.mk/rss/category/SPORT" }
  ],

  rajon: [
    { name: "Lajme.mk", url: "https://lajme.mk/rss/category/lajmemaqedoni" },
    { name: "Balkan Insight", url: "https://balkaninsight.com/feed/" },
    { name: "Balkan Insight Kosova", url: "https://balkaninsight.com/category/bi/kosovo/feed/" },
    { name: "Balkan Insight Maqedonia", url: "https://balkaninsight.com/category/bi/macedonia/feed/" },
    { name: "VOA Ballkani", url: "https://www.zeriamerikes.com/rssfeeds" },
    { name: "Newsmax Balkans", url: "https://newsmaxbalkans.al/feed/" },
    { name: "Vox Albania Rajon", url: "https://vox-al.com/category/rajon/feed/" },
    { name: "Telegrafi Rajoni", url: "https://telegrafi.com/lajme/rajoni/feed/" },
    { name: "Koha Rajoni", url: "https://www.koha.net/arberi/rss" }
  ]
};

const TREND_RULES = {
  politike: {
    label: "Politikë",
    words: [
      "qeveri", "kuvend", "parlament", "kryeminist", "president", "minist",
      "zgjedhj", "partia", "opozit", "ligj", "dialog", "be", "bruksel",
      "ambasad", "komision", "vot", "kandidat", "kryetar", "bashki", "diplomac"
    ]
  },
  ekonomi: {
    label: "Ekonomi",
    words: [
      "ekonom", "biznes", "euro", "lek", "bank", "çmim", "pag", "taks",
      "tatim", "buxhet", "investim", "treg", "energji", "import", "eksport",
      "kompani", "punësim", "inflacion", "financ"
    ]
  },
  kronike: {
    label: "Kronikë & Shoqëri",
    words: [
      "polici", "prokuror", "gjykat", "arrest", "aksident", "vdiq", "plagos",
      "hetim", "krim", "burg", "shëndet", "spital", "shkoll", "mot",
      "temperatur", "komun", "qytet"
    ]
  },
  sport: {
    label: "Sport",
    words: [
      "futboll", "basketboll", "tenis", "golf", "voleyboll", "handboll",
      "olimpiad", "kupa", "ligë", "ligës", "ndeshje", "gol", "gola",
      "fitore", "humbje", "barazim", "kampionat", "transferim", "transferimet",
      "lojtar", "trajner", "stadium", "golashënues", "superligë", "champions",
      "europa league", "world cup", "fifa", "uefa", "nba", "nfl", "f1"
    ]
  },
  rajon: {
    label: "Rajon",
    words: [
      "maqedoni", "shqipëri", "serbi", "boshnjë", "mal i zi", "kroaci",
      "sloveni", "bullgari", "greqi", "turqi", "ballkan", "ballkanit",
      "beograd", "sarajevë", "zagreb", "skopje", "tirana", "podgorica"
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
  const mediaMatch = block.match(
    /<(?:media:content|media:thumbnail|enclosure)[^>]+url=["']([^"']+)["']/i
  );
  if (mediaMatch && /^https?:\/\//i.test(mediaMatch[1])) return mediaMatch[1];

  const imgMatch = String(bodyHtml || "").match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && /^https?:\/\//i.test(imgMatch[1])) return imgMatch[1];

  return "";
}

function detectTrend(text) {
  const lower = String(text || "").toLowerCase();

  for (const [key, rule] of Object.entries(TREND_RULES)) {
    if (rule.words.some((word) => lower.includes(word))) {
      return { key, label: rule.label };
    }
  }

  return { key: "tjera", label: "Aktualitet" };
}

function parseRssItems(xml, sourceName) {
  const blocks = String(xml || "").match(/<item\b[\s\S]*?<\/item>/gi) || [];

  return blocks.map((block) => {
    const rawTitle = extractTag(block, "title");
    const rawLink =
      stripTags(extractTag(block, "link")) ||
      stripTags(extractTag(block, "guid"));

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
        Accept: "application/rss+xml, application/xml, text/xml, */*"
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
const maxAgeMs = 24 * 60 * 60 * 1000; // 24 orë
const cutoff = now - maxAgeMs;

const result = {
  updatedAt: new Date(now).toISOString(),
  kosova: [],
  shqiperia: [],
  sport: [],
  rajon: []
};

for (const [category, sources] of Object.entries(FEEDS)) {
  const lists = await Promise.all(sources.map(fetchSource));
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
    .slice(0, 200);
}

fs.writeFileSync("lajmet.json", JSON.stringify(result, null, 2), "utf8");

console.log(
  "U përditësua lajmet.json. Kosova:",
  result.kosova.length,
  "| Shqipëria:",
  result.shqiperia.length,
  "| Sport:",
  result.sport.length,
  "| Rajon:",
  result.rajon.length
);
