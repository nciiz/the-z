import { defaultLayout, GuildConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import Editor from "./Editor";

export const dynamic = "force-dynamic";

export default async function ImagesPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const config: any = await GuildConfig.findOne({ guildId }).lean();
  const s = config?.suggestions ?? {};
  const saved = config?.imageLayouts ?? {};
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">تصميم الصور</h2>
      <Editor
        guildId={guildId}
        initial={{
          welcome: saved.welcome ?? defaultLayout("welcome"),
          leave: saved.leave ?? defaultLayout("leave"),
          suggestion: saved.suggestion ?? defaultLayout("suggestion", {
            titleText: s.imageTitle, titleColor: s.imageTitleColor, usernameColor: s.usernameColor,
            tagColor: s.tagColor, contentColor: s.contentColor, footerText: s.footerText, footerColor: s.footerColor
          })
        }}
        fallbacks={{ welcome: config?.welcome?.imageBackground ?? "", leave: config?.leave?.imageBackground ?? "", suggestion: s.backgroundImage ?? "" }}
      />
    </div>
  );
}
