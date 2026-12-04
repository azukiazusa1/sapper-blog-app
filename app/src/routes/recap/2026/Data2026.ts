import stats from "./stats.json";

/**
 * 2026 Recap のデータ。
 * - stats.json は `node scripts/recap-2026-data.mjs <締め日>` で生成する
 * - 人気記事と登壇は手で書く。null の項目が残っていると OGP 撮影スクリプトが止まる
 */

export type FeatureId =
  | "count"
  | "tags"
  | "popular"
  | "talks"
  | "quiz"
  | "monthly";

/** 目次の並びとノンブル。選んだ順に関係なく固定 */
export const features: ReadonlyArray<{ id: FeatureId; page: number }> = [
  { id: "count", page: 2 },
  { id: "tags", page: 4 },
  { id: "popular", page: 6 },
  { id: "talks", page: 8 },
  { id: "quiz", page: 10 },
  { id: "monthly", page: 12 },
];

/** タグ名からタグページのスラッグへの対応（Contentful の slug と一致させる） */
const tagSlugs: Record<string, string> = {
  AI: "ai",
  "claude-code": "claude-code",
  CSS: "css",
  MCP: "mcp",
  HTML: "html",
  React: "react",
  アクセシビリティ: "accessibility",
  "agent skills": "agent-skills",
};

export interface PopularPost {
  slug: string;
  title: { ja: string; en: string };
  about: { ja: string; en: string };
  thumbnail: { url: string; title: string } | null;
  /** GA の閲覧数。公開前に popular.json へ recap コマンドの結果を書く */
  views: number | null;
}

export interface Talk {
  /** YYYY-MM-DD。未確認なら null */
  date: string | null;
  event: string;
  title: string;
  url: string | null;
}

export const recap2026 = {
  ...stats,
  topTags: stats.topTags.map((tag) => ({
    ...tag,
    slug: tagSlugs[tag.name] ?? null,
  })),
  // TODO(公開前): `npm run recap -w packages/content-management -- 2026` の GA の結果を
  // popular.json に書き、scripts/recap-2026-data.mjs を実行し直す
  popularPosts: stats.popularPosts as PopularPost[],
  // TODO(公開前): 日付・URL・7 月のイベント名を確認する
  talks: [
    {
      date: null,
      event: "the-night-before-the-presentation 5",
      title: "習慣とAIと環境 — 技術探求を続ける3つの鍵",
      url: null,
    },
    {
      date: null,
      event: "フロントエンドカンファレンス名古屋 2026",
      title:
        "フロントエンドの相手が変わった - AIが加わったWebの新しいインターフェース設計",
      url: null,
    },
    {
      date: null,
      event: "（イベント名未確認）",
      title: "ボーイスカウトルールでメモリやスキルを改善しよう",
      url: null,
    },
    {
      date: null,
      event: "JSConf JP 2026",
      title: "TypeScript AI エージェントフレームワークの話（仮）",
      url: null,
    },
    {
      date: null,
      event: "Jev活用の最前線",
      title: "Jev で実現する Generative UI",
      url: null,
    },
    {
      date: "2026-12-14",
      event: "LayerX Web Frontend Night",
      title: "AI 時代のフロントエンド開発を再定義する",
      url: null,
    },
  ] as Talk[],
};

/** 公開前の確認に使う。未確定の項目を列挙する */
export const missingRecapData = (): string[] => {
  const missing: string[] = [];
  if (recap2026.popularPosts.length < 3) missing.push("popularPosts");
  recap2026.popularPosts.forEach((post, i) => {
    if (post.views === null) missing.push(`popularPosts[${i}].views`);
  });
  recap2026.talks.forEach((talk, i) => {
    if (talk.date === null) missing.push(`talks[${i}].date`);
    if (talk.url === null) missing.push(`talks[${i}].url`);
  });
  recap2026.topTags.forEach((tag) => {
    if (tag.slug === null) missing.push(`tagSlugs.${tag.name}`);
  });
  return missing;
};
