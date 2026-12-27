import type { FreeGameOffer } from "./aggregator";

const FALLBACK_COLOR = 0x315c43;

const STORE_DOMAINS: Record<string, string> = {
  Steam: "store.steampowered.com", "Epic Games Store": "epicgames.com", GOG: "gog.com", "itch.io": "itch.io",
  IndieGala: "indiegala.com", "Humble Bundle": "humblebundle.com", Ubisoft: "ubisoft.com", "Microsoft Store": "xbox.com",
  "Amazon Games": "amazon.com", "Prime Gaming": "gaming.amazon.com", Stove: "onstove.com", Fanatical: "fanatical.com",
  "Green Man Gaming": "greenmangaming.com", GamersGate: "gamersgate.com", Gamesplanet: "gamesplanet.com"
};

// إزالة كل الإيموجيات من النصوص (بما فيها الرموز التعبيرية القادمة من المصادر)
const EMOJI_RE =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D\u20E3]/gu;

export function stripEmojis(value: unknown): string {
  return String(value ?? "")
    .replace(EMOJI_RE, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return value.slice(0, Math.max(0, max - 3)).trimEnd() + "...";
}

// تنظيف شرح اللعبة من وسوم HTML البسيطة (بعض المصادر ترسل شرحاً بصيغة HTML)
function cleanDescription(value: unknown): string {
  return stripEmojis(
    String(value ?? "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
  )
    .replace(/\s+/g, " ")
    .trim();
}

export interface FreeGameMessageOptions {
  colorHex?: string | null;
  mentionRoleId?: string | null;
}

/** شكل رسالة Discord API جاهز للإرسال من البوت أو من لوحة التحكم */
export interface FreeGameMessagePayload {
  content?: string;
  embeds: any[];
  components: any[];
}

/**
 * يبني رسالة إشعار لعبة مجانية بدون أي إيموجي:
 * Embed فيه اسم اللعبة وتحته شرحها وصورتها، مع زر "إضافة اللعبة للمكتبة"
 * وزر "مشاهدة إعلان اللعبة" إن وُجد رابط إعلان حقيقي.
 */
export function buildFreeGameMessage(
  offer: FreeGameOffer,
  options: FreeGameMessageOptions = {}
): FreeGameMessagePayload {
  const title = truncate(stripEmojis(offer.title) || "لعبة مجانية", 256);
  const store = truncate(stripEmojis(offer.store) || "PC", 100);
  const descriptionText = cleanDescription(offer.description);
  const description = descriptionText
    ? truncate(descriptionText, 1000)
    : truncate(stripEmojis(`اللعبة متاحة الآن مجاناً على ${store}.`), 1000);

  let color = FALLBACK_COLOR;
  if (options.colorHex) {
    const parsed = parseInt(String(options.colorHex).replace("#", ""), 16);
    if (Number.isFinite(parsed)) color = parsed;
  }

  const embed: any = {
    title,
    url: offer.url,
    description,
    color
  };
  if (offer.imageUrl) embed.image = { url: offer.imageUrl };

  // المنصة: اسمها وأيقونتها كصورة مصغرة
  embed.fields = [{ name: "المنصة", value: store, inline: true }];
  const ends = offer.endsAt ? Date.parse(offer.endsAt) : NaN;
  if (Number.isFinite(ends)) embed.fields.push({ name: "ينتهي العرض", value: `<t:${Math.floor(ends / 1000)}:R>`, inline: true });
  const domain = STORE_DOMAINS[store];
  if (domain) embed.thumbnail = { url: `https://www.google.com/s2/favicons?domain=${domain}&sz=128` };

  const buttons: any[] = [
    {
      type: 2,
      style: 5,
      label: "إضافة اللعبة للمكتبة",
      url: offer.url
    }
  ];

  if (offer.trailerUrl && /^https?:\/\//i.test(offer.trailerUrl)) {
    buttons.push({
      type: 2,
      style: 5,
      label: "مشاهدة إعلان اللعبة",
      url: offer.trailerUrl
    });
  }

  const payload: FreeGameMessagePayload = {
    embeds: [embed],
    components: [
      {
        type: 1,
        components: buttons
      }
    ]
  };

  const roleDigits = options.mentionRoleId
    ? String(options.mentionRoleId).replace(/[^0-9]/g, "")
    : "";
  if (roleDigits) payload.content = `<@&${roleDigits}>`;

  return payload;
}
