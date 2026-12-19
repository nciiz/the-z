/**
 * جالب عروض الألعاب المجانية الحقيقية على PC من مصادر عامة موثوقة:
 *  - GamerPower: تجميع إعلانات الإتاحة المجانية (Steam / Epic / GOG / itch.io / IndieGala / Stove ...)
 *  - CheapShark: صفقات بخصم 100% (سعر البيع 0 وسعر أصلي أكبر من 0) من متاجر PC النشطة
 *  - Epic Games Store: نقطة النهاية الرسمية للعروض الترويجية المجانية
 *  - Steam: بحث المتجر الرسمي عن التخفيضات المجانية (خصم 100%) + تفاصيل التطبيق الرسمية
 *
 * لا توجد أي بيانات وهمية أو تجريبية: كل عرض يجب أن يحمل رابطاً حقيقياً
 * وسعراً أصلياً أكبر من صفر (أي أن اللعبة كانت مدفوعة ثم أصبحت مجانية).
 */

export type FreeGameSource = "gamerpower" | "cheapshark" | "epic" | "steam";

export interface FreeGameOffer {
  /** مفتاح موحّد لمنع التكرار عبر المصادر: المتجر + الاسم المُطبَّع */
  key: string;
  /** المصدر الأساسي الذي قدّم أغنى البيانات */
  source: FreeGameSource;
  /** كل المصادر التي رصدت نفس العرض */
  sources: FreeGameSource[];
  /** معرّفات العرض داخل المصادر (للتتبع) */
  sourceIds: string[];
  title: string;
  store: string;
  originalPriceUsd: number | null;
  discountPercent: number;
  url: string;
  imageUrl: string | null;
  description: string | null;
  /** رابط إعلان/ترايلر اللعبة الرسمي إن وُجد */
  trailerUrl: string | null;
  platforms: string[];
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
}

export interface FetchFreeGamesOptions {
  timeoutMs?: number;
  /** يُستخدم في الاختبارات لحقن fetch وهمي */
  fetchImpl?: typeof fetch;
  now?: Date;
  userAgent?: string;
}

export interface FreeGamesFetchResult {
  offers: FreeGameOffer[];
  errors: string[];
  fetchedAt: string;
}

export const FREE_GAMES_POLL_INTERVAL_MS = 10 * 60_000;

const DEFAULT_USER_AGENT = "TheZBot/1.0 (Discord bot; free-games notifier)";
const GAMERPOWER_URL = "https://www.gamerpower.com/api/giveaways?platform=pc&type=game";
const CHEAPSHARK_STORES_URL = "https://www.cheapshark.com/api/1.0/stores";
const CHEAPSHARK_DEALS_URL =
  "https://www.cheapshark.com/api/1.0/deals?upperPrice=0&pageSize=60&sortBy=recent";
const EPIC_FREE_GAMES_URL =
  "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=US&allowCountries=US";
const STEAM_SEARCH_URL =
  "https://store.steampowered.com/search/results/?query&start=0&count=100&maxprice=free&specials=1&category1=998&infinite=1&cc=US&l=en";
const STEAM_APPDETAILS_URL = "https://store.steampowered.com/api/appdetails";

interface CheapSharkStoreInfo {
  name: string;
  active: boolean;
}

let cheapSharkStoresCache: {
  expiresAt: number;
  map: Map<string, CheapSharkStoreInfo>;
} | null = null;

async function fetchJson(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs: number,
  userAgent: string
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    const res = await fetchImpl(url, {
      headers: { "User-Agent": userAgent, Accept: "application/json" },
      signal: controller.signal
    });
    if (!res || !res.ok) {
      let host = "المصدر";
      try {
        host = new URL(url).host;
      } catch {}
      throw new Error(`HTTP ${res?.status ?? "error"} من ${host}`);
    }
    return await res.json();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("انتهت مهلة الاتصال");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function toIsoOrNull(value: unknown): string | null {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw || raw.toUpperCase() === "N/A") return null;
  let ms: number;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) {
    // تواريخ GamerPower بهذا الشكل بدون منطقة زمنية — نعتبرها UTC بشكل ثابت
    ms = Date.parse(`${raw.replace(" ", "T")}Z`);
  } else {
    ms = Date.parse(raw);
  }
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

export function parseUsdPrice(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : null;
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/,/g, "").replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** تحويل اسم المنصة/المتجر إلى اسم موحّد للعرض وللتكرار عبر المصادر */
export function canonicalStoreName(raw?: string | null): string | null {
  if (!raw) return null;
  const value = String(raw).replace(/\s+/g, " ").trim();
  if (!value) return null;
  const lower = value.toLowerCase();
  if (
    ["pc", "windows", "game", "games", "drm-free", "drm free", "drm", "key", "steam key"].includes(
      lower
    )
  ) {
    return null;
  }
  if (lower.includes("steam")) return "Steam";
  if (lower.includes("epic")) return "Epic Games Store";
  if (lower.includes("gog")) return "GOG";
  if (lower.includes("itch")) return "itch.io";
  if (lower.includes("indiegala")) return "IndieGala";
  if (lower.includes("humble")) return "Humble Bundle";
  if (lower.includes("ubisoft") || lower.includes("uplay")) return "Ubisoft";
  if (lower.includes("microsoft") || lower.includes("xbox")) return "Microsoft Store";
  if (lower.includes("amazon")) return "Amazon Games";
  if (lower.includes("prime")) return "Prime Gaming";
  if (lower.includes("stove")) return "Stove";
  if (lower.includes("fanatical")) return "Fanatical";
  if (lower.includes("greenman") || lower.includes("green man")) return "Green Man Gaming";
  if (lower.includes("gamersgate")) return "GamersGate";
  if (lower.includes("gamesplanet")) return "Gamesplanet";
  if (lower.includes("gamebillet")) return "GameBillet";
  if (lower.includes("wingamestore")) return "WinGameStore";
  if (lower.includes("allyouplay")) return "AllYouPlay";
  if (lower.includes("dreamgame")) return "DreamGame";
  if (lower.includes("indiegala")) return "IndieGala";
  if (/edition|bundle|pack|dlc|season|pass|expansion|content|bonus/i.test(lower)) return null;
  return value.length <= 30 ? value : null;
}

export function normalizeOfferTitle(title: string): string {
  return String(title ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function offerKey(title: string, store: string): string {
  const normalizedTitle = normalizeOfferTitle(title) || "unknown";
  const normalizedStore = normalizeOfferTitle(store).replace(/\s+/g, "") || "pc";
  return `${normalizedStore}:${normalizedTitle}`;
}

function validateUrl(value: unknown): string | null {
  if (!value) return null;
  try {
    const url = new URL(String(value));
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function cleanDescription(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).replace(/\r?\n+/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 1500) : null;
}

// كلمات تدل على محتوى ليس لعبة مستقلة (DLC / حزم / إضافات / ألبوم صوتي / تجربة...)
const NON_GAME_TITLE_RE = new RegExp(
  [
    "\\bdlc\\b",
    "\\badd[\\s-]?ons?\\b",
    "\\bexpansions?\\b",
    "\\bseason pass\\b",
    "\\bbattle pass\\b",
    "\\bpass\\b",
    "\\bbundles?\\b",
    "\\bpack(?:s|ages?)?\\b",
    "\\bbooster\\b",
    "\\bsoundtracks?\\b",
    "\\bost\\b",
    "\\bdemos?\\b",
    "\\bplaytest\\b",
    "\\bbeta\\b",
    "\\bskins?\\b",
    "\\bcostumes?\\b",
    "\\boutfits?\\b",
    "\\bupgrades?\\b",
    "\\bcurrenc(?:y|ies)\\b",
    "\\bcredits?\\b",
    "\\bsubscriptions?\\b",
    "\\bart\\s?book\\b",
    "\\bwallpapers?\\b",
    "\\bthemes?\\b",
    "\\bavatars?\\b",
    "\\bemotes?\\b",
    "\\bstickers?\\b",
    "\\btrials?\\b",
    "\\bbenchmarks?\\b",
    "\\beditor\\b"
  ].join("|"),
  "i"
);

/** يتحقق أن العنوان يبدو لعبة مستقلة وليس DLC أو حزمة أو محتوى إضافي */
export function isGameOfferTitle(title: string): boolean {
  const value = String(title ?? "").replace(/\s+/g, " ").trim();
  if (!value) return false;
  return !NON_GAME_TITLE_RE.test(value);
}

// ----------------------------- GamerPower -----------------------------

interface GamerPowerItem {
  id?: number | string;
  title?: string;
  worth?: string;
  thumbnail?: string;
  image?: string;
  description?: string;
  open_giveaway_url?: string;
  open_giveaway?: string;
  gamerpower_url?: string;
  published_date?: string;
  end_date?: string;
  platforms?: string;
  status?: string;
  type?: string;
}

function parseGamerPowerItem(item: GamerPowerItem, nowMs: number): FreeGameOffer | null {
  if (!item || !item.title) return null;
  if (item.status && String(item.status).toLowerCase() !== "active") return null;
  // نقبل فقط نوع "لعبة" صراحةً — أي DLC/حزمة/برنامج/فيديو يُرفض
  if (String(item.type ?? "").toLowerCase() !== "game") return null;

  let title = String(item.title).trim();
  let titleStoreHint: string | null = null;
  const giveawayMatch = title.match(/^(.*?)\s*(?:\(([^()]+)\)\s*)?(?:key\s+)?giveaway\s*$/i);
  if (giveawayMatch && giveawayMatch[1].trim()) {
    title = giveawayMatch[1].trim();
    if (giveawayMatch[2]) {
      const mapped = canonicalStoreName(giveawayMatch[2]);
      if (mapped) titleStoreHint = mapped;
      else title = `${title} (${giveawayMatch[2].trim()})`;
    }
  }

  if (!isGameOfferTitle(title)) return null;

  const platformsRaw = String(item.platforms ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  let store = titleStoreHint;
  if (!store) {
    for (const platform of platformsRaw) {
      const mapped = canonicalStoreName(platform);
      if (mapped) {
        store = mapped;
        break;
      }
    }
  }
  if (!store) store = "PC";

  // عرض GamerPower يجب أن يحمل قيمة أصلية حقيقية أكبر من صفر (لعبة كانت مدفوعة)
  const worth = parseUsdPrice(item.worth);
  if (worth == null) return null;

  const endsAt = toIsoOrNull(item.end_date);
  if (endsAt && Date.parse(endsAt) <= nowMs) return null;

  const url = validateUrl(item.open_giveaway_url ?? item.open_giveaway ?? item.gamerpower_url);
  if (!url) return null;

  const imageUrl = validateUrl(item.image) ?? validateUrl(item.thumbnail);
  const key = offerKey(title, store);
  const id = item.id != null ? String(item.id) : key;
  return {
    key,
    source: "gamerpower",
    sources: ["gamerpower"],
    sourceIds: [`gamerpower:${id}`],
    title,
    store,
    originalPriceUsd: Math.round(worth * 100) / 100,
    discountPercent: 100,
    url,
    imageUrl,
    description: cleanDescription(item.description),
    trailerUrl: null,
    platforms: Array.from(new Set(platformsRaw.length ? platformsRaw : ["PC"])),
    startsAt: null,
    endsAt,
    publishedAt: toIsoOrNull(item.published_date)
  };
}

async function fetchGamerPowerOffers(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  userAgent: string,
  nowMs: number
): Promise<FreeGameOffer[]> {
  const raw = await fetchJson(fetchImpl, GAMERPOWER_URL, timeoutMs, userAgent);
  if (!Array.isArray(raw)) throw new Error("استجابة غير صالحة");
  return raw
    .map((item) => parseGamerPowerItem(item as GamerPowerItem, nowMs))
    .filter((offer): offer is FreeGameOffer => offer !== null);
}

// ----------------------------- CheapShark -----------------------------

async function fetchCheapSharkStores(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  userAgent: string,
  useCache: boolean
): Promise<Map<string, CheapSharkStoreInfo>> {
  if (useCache && cheapSharkStoresCache && cheapSharkStoresCache.expiresAt > Date.now()) {
    return cheapSharkStoresCache.map;
  }
  const raw = await fetchJson(fetchImpl, CHEAPSHARK_STORES_URL, timeoutMs, userAgent);
  if (!Array.isArray(raw)) throw new Error("استجابة المتاجر غير صالحة");
  const map = new Map<string, CheapSharkStoreInfo>();
  for (const entry of raw) {
    if (!entry || entry.storeID == null) continue;
    map.set(String(entry.storeID), {
      name: String(entry.storeName ?? `Store ${entry.storeID}`),
      active: Number(entry.isActive) === 1
    });
  }
  if (useCache) {
    cheapSharkStoresCache = { expiresAt: Date.now() + 24 * 60 * 60_000, map };
  }
  return map;
}

interface CheapSharkDeal {
  title?: string;
  dealID?: string;
  storeID?: string | number;
  salePrice?: string;
  normalPrice?: string;
  savings?: string;
  thumb?: string;
  lastChange?: number;
}

function parseCheapSharkDeal(
  deal: CheapSharkDeal,
  stores: Map<string, CheapSharkStoreInfo>
): FreeGameOffer | null {
  if (!deal || !deal.title || !deal.dealID) return null;
  const sale = Number(deal.salePrice);
  const normal = Number(deal.normalPrice);
  if (!Number.isFinite(sale) || sale !== 0) return null;
  if (!Number.isFinite(normal) || normal <= 0) return null;

  const info = stores.get(String(deal.storeID));
  if (!info || !info.active) return null;
  if (/mac/i.test(info.name)) return null;

  const store = info.name;
  const title = String(deal.title).trim();
  if (!isGameOfferTitle(title)) return null;
  const url = validateUrl(`https://www.cheapshark.com/redirect?dealID=${deal.dealID}`);
  if (!url) return null;

  const lastChange = Number(deal.lastChange);
  const publishedAt =
    Number.isFinite(lastChange) && lastChange > 0
      ? new Date(lastChange * 1000).toISOString()
      : null;
  const savings = Number(deal.savings);
  const discountPercent =
    Number.isFinite(savings) && savings > 0 ? Math.min(100, Math.round(savings)) : 100;

  return {
    key: offerKey(title, store),
    source: "cheapshark",
    sources: ["cheapshark"],
    sourceIds: [`cheapshark:${deal.dealID}`],
    title,
    store,
    originalPriceUsd: Math.round(normal * 100) / 100,
    discountPercent,
    url,
    imageUrl: validateUrl(deal.thumb),
    description: null,
    trailerUrl: null,
    platforms: ["PC"],
    startsAt: null,
    endsAt: null,
    publishedAt
  };
}

async function fetchCheapSharkOffers(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  userAgent: string,
  useStoreCache: boolean
): Promise<FreeGameOffer[]> {
  const stores = await fetchCheapSharkStores(fetchImpl, timeoutMs, userAgent, useStoreCache);
  const raw = await fetchJson(fetchImpl, CHEAPSHARK_DEALS_URL, timeoutMs, userAgent);
  if (!Array.isArray(raw)) throw new Error("استجابة غير صالحة");
  return raw
    .map((deal) => parseCheapSharkDeal(deal as CheapSharkDeal, stores))
    .filter((offer): offer is FreeGameOffer => offer !== null);
}

// ----------------------------- Epic Games Store -----------------------------

interface EpicPromoWindow {
  startDate?: string;
  endDate?: string;
  discountSetting?: { discountPercentage?: number };
}

function findActiveEpicPromo(element: any, nowMs: number): EpicPromoWindow | null {
  const groups = element?.promotions?.promotionalOffers;
  if (!Array.isArray(groups)) return null;
  for (const group of groups) {
    const windows = group?.promotionalOffers;
    if (!Array.isArray(windows)) continue;
    for (const win of windows as EpicPromoWindow[]) {
      if (Number(win?.discountSetting?.discountPercentage) !== 0) continue;
      const start = win.startDate ? Date.parse(win.startDate) : NaN;
      const end = win.endDate ? Date.parse(win.endDate) : NaN;
      const startedOk = Number.isNaN(start) || start <= nowMs;
      const endsOk = Number.isNaN(end) || end > nowMs;
      if (startedOk && endsOk) return win;
    }
  }
  return null;
}

function parseEpicElement(element: any, nowMs: number): FreeGameOffer | null {
  if (!element || !element.title) return null;
  const activePromo = findActiveEpicPromo(element, nowMs);
  if (!activePromo) return null;

  const totalPrice = element.price?.totalPrice;
  if (!totalPrice) return null;
  const discountPrice = Number(totalPrice.discountPrice);
  if (!Number.isFinite(discountPrice) || discountPrice !== 0) return null;

  const decimals = Number.isFinite(Number(totalPrice.currencyInfo?.decimals))
    ? Number(totalPrice.currencyInfo.decimals)
    : 2;
  const rawOriginal = Number(totalPrice.originalPrice);
  let originalPriceUsd: number | null = null;
  if (Number.isFinite(rawOriginal) && rawOriginal > 0) {
    originalPriceUsd = Math.round((rawOriginal / 10 ** decimals) * 100) / 100;
  } else {
    originalPriceUsd = parseUsdPrice(totalPrice.fmtPrice?.originalPrice);
  }
  // نتجاهل أي عرض بلا سعر أصلي حقيقي بدل اختراع قيمة
  if (originalPriceUsd == null || originalPriceUsd <= 0) return null;

  const title = String(element.title).trim();
  if (!isGameOfferTitle(title)) return null;
  const store = "Epic Games Store";
  const mappings = Array.isArray(element.catalogNs?.mappings) ? element.catalogNs.mappings : [];
  const mappingSlug = mappings.find((m: any) => m?.pageSlug)?.pageSlug as string | undefined;
  const productSlug =
    typeof element.productSlug === "string" && !element.productSlug.startsWith("[")
      ? element.productSlug
      : null;
  const slug = mappingSlug || productSlug;
  const url = validateUrl(
    slug
      ? `https://store.epicgames.com/en-US/p/${encodeURIComponent(slug)}`
      : "https://store.epicgames.com/en-US/free-games"
  );
  if (!url) return null;

  const images = Array.isArray(element.keyImages) ? element.keyImages : [];
  const image =
    images.find((img: any) =>
      ["OfferImageWide", "DieselStoreFrontWide", "Thumbnail"].includes(img?.type)
    ) ?? images[0];
  const imageUrl = validateUrl(image?.url);

  const startsAt = toIsoOrNull(activePromo.startDate);
  return {
    key: offerKey(title, store),
    source: "epic",
    sources: ["epic"],
    sourceIds: [`epic:${element.id ?? title}`],
    title,
    store,
    originalPriceUsd,
    discountPercent: 100,
    url,
    imageUrl,
    description: cleanDescription(element.description),
    trailerUrl: null,
    platforms: ["PC"],
    startsAt,
    endsAt: toIsoOrNull(activePromo.endDate),
    publishedAt: startsAt
  };
}

async function fetchEpicOffers(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  userAgent: string,
  nowMs: number
): Promise<FreeGameOffer[]> {
  const raw = await fetchJson(fetchImpl, EPIC_FREE_GAMES_URL, timeoutMs, userAgent);
  const elements = raw?.data?.Catalog?.searchStore?.elements;
  if (!Array.isArray(elements)) throw new Error("استجابة غير صالحة");
  return elements
    .map((element) => parseEpicElement(element, nowMs))
    .filter((offer): offer is FreeGameOffer => offer !== null);
}

// ----------------------------- Steam -----------------------------

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  reg: "®",
  trade: "™",
  copy: "©"
};

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const isHex = entity[1]?.toLowerCase() === "x";
      const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }
    return HTML_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

interface SteamSearchRow {
  appid: string;
  title: string;
  originalPriceUsd: number;
  discountPercent: number;
  imageUrl: string | null;
  url: string;
}

/**
 * يحلّل HTML نتائج بحث Steam الرسمي (results_html) ويستبقي فقط الصفوف
 * التي سعرها النهائي 0 وسعرها الأصلي أكبر من 0 (خصم 100%).
 */
function parseSteamSearchRows(html: string): SteamSearchRow[] {
  const rows: SteamSearchRow[] = [];
  const rowRe = /<a\b[^>]*\bclass="[^"]*\bsearch_result_row\b[^"]*"[^>]*>[\s\S]*?<\/a>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRe.exec(html)) !== null) {
    const row = rowMatch[0];

    // نقتصر على صفحات التطبيقات الفردية (/app/<id>/) لاستبعاد الحزم
    const appMatch = row.match(/\/app\/(\d+)\//);
    if (!appMatch) continue;
    const appid = appMatch[1];

    const titleMatch = row.match(/<span\b[^>]*class="[^"]*\btitle\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    if (!titleMatch) continue;
    const title = decodeHtmlEntities(titleMatch[1].replace(/<[^>]*>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
    if (!title || !isGameOfferTitle(title)) continue;

    const finalCentsRaw = row.match(/data-price-final="(\d+)"/)?.[1];
    if (finalCentsRaw == null || Number(finalCentsRaw) !== 0) continue;

    const discountRaw = row.match(/data-discount="(\d+)"/)?.[1];
    const discountPercent = discountRaw != null ? Number(discountRaw) : NaN;

    const originalLabel = row.match(/discount_original_price[^>]*>([^<]+)</)?.[1];
    const originalPriceUsd = parseUsdPrice(decodeHtmlEntities(originalLabel ?? ""));
    if (originalPriceUsd == null) continue;

    // صف بلا خصم 100% مصرّح به لا يُقبل حتى لو تلاعب الترتيب بالسعر النهائي
    if (Number.isFinite(discountPercent) && discountPercent !== 100) continue;

    const imageMatch = row.match(/<img\b[^>]*\bsrc="([^"]+)"/i);
    const url = validateUrl(`https://store.steampowered.com/app/${appid}/`);
    if (!url) continue;

    rows.push({
      appid,
      title,
      originalPriceUsd: Math.round(originalPriceUsd * 100) / 100,
      discountPercent: 100,
      imageUrl: validateUrl(imageMatch ? decodeHtmlEntities(imageMatch[1]) : null),
      url
    });
  }
  return rows;
}

interface SteamMovie {
  name?: string;
  highlight?: boolean;
  mp4?: { max?: string; "480"?: string };
  webm?: { max?: string; "480"?: string };
  hls_h264?: string;
  dash_h264?: string;
  dash_av1?: string;
}

interface SteamAppDetails {
  name?: string;
  type?: string;
  price_overview?: { discount_percent?: number; initial?: number } | null;
  header_image?: string;
  short_description?: string;
  movies?: SteamMovie[];
}

/** يستخرج رابط إعلان/ترايلر Steam الرسمي إن وُجد (يفضّل MP4 ثم WebM ثم HLS) */
function pickSteamTrailer(details: SteamAppDetails | null): string | null {
  const movies = Array.isArray(details?.movies) ? details!.movies : [];
  if (movies.length === 0) return null;
  const movie = movies.find((item) => item?.highlight) ?? movies[0];
  return validateUrl(
    movie?.mp4?.max ??
      movie?.mp4?.["480"] ??
      movie?.webm?.max ??
      movie?.webm?.["480"] ??
      movie?.hls_h264 ??
      movie?.dash_h264 ??
      movie?.dash_av1
  );
}

/**
 * إثراء بيانات Steam من واجهة appdetails الرسمية (وصف، صورة، التحقق من النوع
 * وأن الخصم 100%). إن فشل الطلب الثانوي نُبقي بيانات نتيجة البحث دون فقدانها.
 */
async function enrichSteamRow(
  row: SteamSearchRow,
  fetchImpl: typeof fetch,
  timeoutMs: number,
  userAgent: string
): Promise<FreeGameOffer | null> {
  let details: SteamAppDetails | null = null;
  try {
    const raw = await fetchJson(
      fetchImpl,
      `${STEAM_APPDETAILS_URL}?appids=${row.appid}&cc=us&l=en`,
      timeoutMs,
      userAgent
    );
    const entry = raw?.[row.appid];
    if (entry && entry.success === true && entry.data) {
      details = entry.data as SteamAppDetails;
    }
  } catch {
    details = null;
  }

  if (details) {
    if (details.type && String(details.type).toLowerCase() !== "game") return null;
    const price = details.price_overview;
    if (price) {
      const pct = Number(price.discount_percent);
      if (Number.isFinite(pct) && pct !== 100) return null;
    }
  }

  const title = (details?.name && decodeHtmlEntities(details.name).trim()) || row.title;
  if (!isGameOfferTitle(title)) return null;
  const store = "Steam";
  const originalCents = Number(details?.price_overview?.initial);
  const originalPriceUsd =
    Number.isFinite(originalCents) && originalCents > 0
      ? Math.round(originalCents) / 100
      : row.originalPriceUsd;

  return {
    key: offerKey(title, store),
    source: "steam",
    sources: ["steam"],
    sourceIds: [`steam:${row.appid}`],
    title,
    store,
    originalPriceUsd,
    discountPercent: 100,
    url: row.url,
    imageUrl: validateUrl(details?.header_image) ?? row.imageUrl,
    description: cleanDescription(details?.short_description),
    trailerUrl: pickSteamTrailer(details),
    platforms: ["PC", "Steam"],
    startsAt: null,
    endsAt: null,
    publishedAt: null
  };
}

async function fetchSteamOffers(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  userAgent: string
): Promise<FreeGameOffer[]> {
  const raw = await fetchJson(fetchImpl, STEAM_SEARCH_URL, timeoutMs, userAgent);
  if (raw?.success !== 1 || typeof raw?.results_html !== "string") {
    throw new Error("استجابة غير صالحة");
  }
  const rows = parseSteamSearchRows(raw.results_html);
  if (rows.length === 0) return [];
  const enriched = await Promise.all(
    rows.map((row) => enrichSteamRow(row, fetchImpl, timeoutMs, userAgent))
  );
  return enriched.filter((offer): offer is FreeGameOffer => offer !== null);
}

// ----------------------------- دمج وإزالة التكرار -----------------------------

const SOURCE_PRIORITY: Record<FreeGameSource, number> = {
  steam: 4,
  gamerpower: 3,
  epic: 2,
  cheapshark: 1
};

function mergeOffers(offers: FreeGameOffer[]): FreeGameOffer[] {
  const byKey = new Map<string, FreeGameOffer>();
  for (const offer of offers) {
    const existing = byKey.get(offer.key);
    if (!existing) {
      byKey.set(offer.key, {
        ...offer,
        sources: Array.from(new Set(offer.sources)),
        sourceIds: Array.from(new Set(offer.sourceIds))
      });
      continue;
    }
    const primary =
      SOURCE_PRIORITY[offer.source] > SOURCE_PRIORITY[existing.source] ? offer : existing;
    const secondary = primary === offer ? existing : offer;
    const maxPrice = Math.max(
      primary.originalPriceUsd ?? 0,
      secondary.originalPriceUsd ?? 0
    );
    const merged: FreeGameOffer = {
      ...secondary,
      ...primary,
      key: existing.key,
      title: primary.title || secondary.title,
      store:
        primary.store && primary.store !== "PC"
          ? primary.store
          : secondary.store || primary.store,
      originalPriceUsd:
        maxPrice > 0 ? maxPrice : primary.originalPriceUsd ?? secondary.originalPriceUsd ?? null,
      url: primary.url || secondary.url,
      imageUrl: primary.imageUrl ?? secondary.imageUrl,
      description: primary.description ?? secondary.description,
      trailerUrl: primary.trailerUrl ?? secondary.trailerUrl,
      platforms: Array.from(new Set([...existing.platforms, ...offer.platforms])),
      startsAt: primary.startsAt ?? secondary.startsAt,
      endsAt: primary.endsAt ?? secondary.endsAt,
      publishedAt: primary.publishedAt ?? secondary.publishedAt,
      sources: Array.from(new Set([...existing.sources, ...offer.sources])),
      sourceIds: Array.from(new Set([...existing.sourceIds, ...offer.sourceIds]))
    };
    byKey.set(offer.key, merged);
  }

  const timeOf = (offer: FreeGameOffer) => {
    const ts = Date.parse(offer.publishedAt ?? offer.startsAt ?? "");
    return Number.isNaN(ts) ? 0 : ts;
  };
  return Array.from(byKey.values()).sort(
    (a, b) =>
      timeOf(b) - timeOf(a) ||
      (b.originalPriceUsd ?? 0) - (a.originalPriceUsd ?? 0) ||
      a.title.localeCompare(b.title)
  );
}

export async function fetchFreeGameOffers(
  options: FetchFreeGamesOptions = {}
): Promise<FreeGamesFetchResult> {
  const timeoutMs = Math.max(1000, options.timeoutMs ?? 15_000);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const useStoreCache = !options.fetchImpl;

  const errors: string[] = [];
  const all: FreeGameOffer[] = [];

  const runSource = async (label: string, loader: () => Promise<FreeGameOffer[]>) => {
    try {
      const offers = await loader();
      all.push(...offers);
    } catch (err) {
      errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  await Promise.all([
    runSource("GamerPower", () =>
      fetchGamerPowerOffers(fetchImpl, timeoutMs, userAgent, nowMs)
    ),
    runSource("CheapShark", () =>
      fetchCheapSharkOffers(fetchImpl, timeoutMs, userAgent, useStoreCache)
    ),
    runSource("Epic Games Store", () => fetchEpicOffers(fetchImpl, timeoutMs, userAgent, nowMs)),
    runSource("Steam", () => fetchSteamOffers(fetchImpl, timeoutMs, userAgent))
  ]);

  return {
    offers: mergeOffers(all),
    errors,
    fetchedAt: now.toISOString()
  };
}
