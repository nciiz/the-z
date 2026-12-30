import { botHeaders } from "./discord";

const cache = new Map<string, { name: string; expires: number }>();

/** أسماء المستخدمين من ديسكورد مع كاش ساعة، وعند الفشل يبقى الآيدي */
export async function getUserNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id) => /^\d{17,20}$/.test(id)))].slice(0, 60);
  const names = new Map<string, string>();
  // دفعات صغيرة حتى لا نتجاوز حد الطلبات
  for (let i = 0; i < unique.length; i += 5) {
    await Promise.all(unique.slice(i, i + 5).map(async (id) => {
      const hit = cache.get(id);
      if (hit && hit.expires > Date.now()) return void names.set(id, hit.name);
      const res = await fetch(`https://discord.com/api/v10/users/${id}`, { headers: botHeaders(), cache: "no-store" }).catch(() => null);
      if (!res?.ok) return;
      const user = (await res.json()) as { username: string; global_name?: string | null };
      const name = user.global_name || user.username;
      cache.set(id, { name, expires: Date.now() + 3_600_000 });
      names.set(id, name);
    }));
  }
  return names;
}
