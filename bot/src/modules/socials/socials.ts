import { EmbedBuilder } from "discord.js";
import { ISocialSubscription, SocialState } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { getGuildConfig } from "../../utils/guildConfig";
import { logError } from "../../utils/logger";

interface Post { id: string; title: string; url: string; image: string | null; author: string }

const logo = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
const PLATFORMS = {
  kick: { name: "Kick", domain: "kick.com", color: 0x53fc18, label: "بث مباشر الآن" },
  youtube: { name: "YouTube", domain: "youtube.com", color: 0xff0000, label: "جديد على القناة" }
};

const request = (url: string, init: RequestInit = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });

let kickToken: { value: string; expires: number } | null = null;

/** الواجهة الرسمية لـ Kick تحتاج مفاتيح تطبيق */
async function kickPosts(slug: string): Promise<Post[]> {
  const { KICK_CLIENT_ID: id, KICK_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error("KICK_CLIENT_ID و KICK_CLIENT_SECRET غير مضبوطين");
  if (!kickToken || kickToken.expires < Date.now()) {
    const res = await request("https://id.kick.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret })
    });
    if (!res.ok) throw new Error(`Kick token ${res.status}`);
    const data = (await res.json()) as { access_token: string; expires_in: number };
    kickToken = { value: data.access_token, expires: Date.now() + (data.expires_in - 60) * 1000 };
  }
  const res = await request(`https://api.kick.com/public/v1/channels?slug=${encodeURIComponent(slug)}`, { headers: { Authorization: `Bearer ${kickToken.value}` } });
  if (res.status === 401) kickToken = null;
  if (!res.ok) throw new Error(`Kick ${slug}: ${res.status}`);
  const channel = ((await res.json()) as { data?: any[] }).data?.[0];
  if (!channel?.stream?.is_live) return [];
  return [{
    id: String(channel.stream.start_time), title: channel.stream_title || `${slug} على البث`,
    url: `https://kick.com/${slug}`, image: channel.stream.thumbnail || null, author: slug
  }];
}

const decode = (v: string) => v.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** خلاصة يوتيوب العامة: تشمل الفيديوهات والبثوث بدون مفتاح */
async function youtubePosts(channelId: string): Promise<Post[]> {
  const res = await request(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`);
  if (!res.ok) throw new Error(`YouTube ${channelId}: ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 5).map(([, entry]) => {
    const tag = (name: string) => decode(entry.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? "");
    const id = tag("yt:videoId");
    return { id, title: tag("title"), url: `https://www.youtube.com/watch?v=${id}`, image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, author: tag("name") };
  }).filter((post) => post.id);
}

async function check(client: ExtendedClient, guildId: string, sub: ISocialSubscription, cache: Map<string, Promise<Post[]>>) {
  const source = `${sub.platform}:${sub.source}`;
  if (!cache.has(source)) cache.set(source, sub.platform === "kick" ? kickPosts(sub.source) : youtubePosts(sub.source));
  const posts = await cache.get(source)!;
  if (!posts.length) return;

  const key = `${source}:${sub.channelId}`;
  const state = await SocialState.findOne({ guildId, key });
  const seen = new Set<string>(state?.lastIds ?? []);
  // أول فحص ليوتيوب يحفظ الموجود فقط حتى لا تُرسل الفيديوهات القديمة
  const fresh = !state && sub.platform === "youtube" ? [] : posts.filter((p) => !seen.has(p.id)).reverse();

  const channel = fresh.length ? await client.channels.fetch(sub.channelId).catch(() => null) : null;
  // لا نرسل خارج السيرفر صاحب الإعداد
  if (fresh.length && (!channel?.isTextBased() || !("send" in channel) || !("guildId" in channel) || channel.guildId !== guildId)) return;
  const platform = PLATFORMS[sub.platform];
  for (const post of fresh) {
    const embed = new EmbedBuilder()
      .setColor(platform.color)
      .setAuthor({ name: `${platform.name} | ${platform.label}` })
      .setTitle(post.title.slice(0, 256))
      .setURL(post.url)
      .setDescription(post.author)
      .setThumbnail(logo(platform.domain))
      .setTimestamp();
    if (post.image) embed.setImage(post.image);
    const mention = sub.roleId ? `<@&${sub.roleId}>` : "";
    await (channel as any).send({
      content: [mention, sub.message].filter(Boolean).join(" ") || undefined,
      embeds: [embed],
      allowedMentions: { roles: sub.roleId ? [sub.roleId] : [] }
    });
  }
  await SocialState.findOneAndUpdate({ guildId, key }, { $set: { lastIds: [...new Set([...posts.map((p) => p.id), ...seen])].slice(0, 30) } }, { upsert: true });
}

export function startSocialScheduler(client: ExtendedClient): void {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    const cache = new Map<string, Promise<Post[]>>();
    try {
      for (const guildId of client.guilds.cache.keys()) {
        for (const sub of (await getGuildConfig(client, guildId)).socials ?? []) {
          await check(client, guildId, sub, cache).catch((err) => logError("socials", err));
        }
      }
    } catch (err) {
      logError("socials", err);
    } finally {
      running = false;
    }
  }, 3 * 60_000);
}
