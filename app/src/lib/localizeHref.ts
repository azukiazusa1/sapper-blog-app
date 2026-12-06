import { localizeHref as paraglideLocalizeHref } from "$paraglide/runtime";

/**
 * paraglide の localizeHref は英語版のトップを "/en/" と末尾スラッシュ付きで返す。
 * trailingSlash = "never" では "/en/" が "/en" へリダイレクトされるため、ルート以外の末尾スラッシュを取り除く。
 */
export const localizeHref = (
  ...args: Parameters<typeof paraglideLocalizeHref>
): string => {
  const href = paraglideLocalizeHref(...args);
  return href.length > 1 && href.endsWith("/") ? href.slice(0, -1) : href;
};
