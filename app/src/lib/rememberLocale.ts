import { localStorageKey } from "$paraglide/runtime";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * 言語切り替えリンクで選んだ言語を保存する。
 * lang Cookie は Cloudflare の Redirect Rules が読み、Cookie があれば Accept-Language による
 * 英語版への自動リダイレクトをしない
 */
export const rememberLocale = (locale: string) => {
  localStorage.setItem(localStorageKey, locale);
  document.cookie = `lang=${encodeURIComponent(locale)}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax; secure`;
};
