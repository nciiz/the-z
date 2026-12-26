import { defaultLayout, IImageLayout } from "@thez/shared";
import { renderLayout } from "../../utils/renderLayout";

export interface SuggestionImageOptions {
  layout?: IImageLayout;
  backgroundUrl?: string;
  titleText?: string;
  titleColor?: string;
  usernameColor?: string;
  tagColor?: string;
  contentColor?: string;
  footerText?: string;
  footerColor?: string;
}

/** صورة الاقتراح حسب تصميم لوحة التحكم */
export async function generateSuggestionImage(
  user: { username: string; tag: string; avatarURL: string },
  content: string,
  options: SuggestionImageOptions = {}
): Promise<Buffer> {
  const { layout, backgroundUrl, ...old } = options;
  return renderLayout("suggestion", layout ?? defaultLayout("suggestion", old), backgroundUrl, user.avatarURL, {
    "user.name": user.username,
    "user.tag": user.tag,
    content
  });
}
