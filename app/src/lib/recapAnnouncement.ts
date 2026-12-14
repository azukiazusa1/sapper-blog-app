/**
 * 2026 Recap のお知らせ（サイトのバナーとヘッダーの NEW バッジ）。
 * ページはプリレンダーされるので、表示の判定はブラウザで行う。
 * 2027-01-01（日本時間）になると自動で出なくなる。
 */
export const RECAP_2026_PATH = "/recap/2026";
export const RECAP_2026_BANNER_KEY = "recap-2026-banner-dismissed";
const ANNOUNCEMENT_END = Date.parse("2027-01-01T00:00:00+09:00");

export const isRecap2026Announced = (now: number = Date.now()) =>
  now < ANNOUNCEMENT_END;
