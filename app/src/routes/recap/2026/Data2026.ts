import { m } from "$paraglide/messages";
import stats from "./stats.json";

/**
 * 2026 Recap のデータ。
 * - stats.json は `node scripts/recap-2026-data.mjs <締め日>` で生成する
 * - 登壇は /talks と同じ文言（talkTimeline のメッセージ）を使う。null の項目が残っていると OGP 撮影スクリプトが止まる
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
  /** 公開から 30 日間の GA の閲覧数。`npm run recap:popular -w packages/content-management -- <締め日>` で popular.json に書く */
  views: number | null;
}

export interface Talk {
  /** YYYY-MM-DD。未確認なら null */
  date: string | null;
  /** 表示時の言語で文言を返す */
  event: () => string;
  title: () => string;
  url: string | null;
}

export const recap2026 = {
  ...stats,
  topTags: stats.topTags.map((tag) => ({
    ...tag,
    slug: tagSlugs[tag.name] ?? null,
  })),
  // TODO(公開前): `npm run recap:popular -w packages/content-management -- <締め日>` で
  // popular.json を書き、scripts/recap-2026-data.mjs を同じ締め日で実行し直す
  popularPosts: stats.popularPosts as PopularPost[],
  // /talks の 2026 年の登壇（components/TalkTimelines.svelte）と 12/14 の登壇
  talks: [
    {
      date: "2026-01-18",
      event: m.talkTimeline08EventTitle,
      title: m.talkTimeline08PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/xi-guan-toaitohuan-jing-ji-shu-tan-qiu-wosok-keru3tunojian",
    },
    {
      date: "2026-01-22",
      event: m.talkTimeline07EventTitle,
      title: m.talkTimeline07PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/ai-niyoruinsidentochu-dong-diao-cha-nozi-dong-hua-woxing-u-ai-insidentokomandawozuo-tutahua",
    },
    {
      date: "2026-02-12",
      event: m.talkTimeline06EventTitle,
      title: m.talkTimeline06PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/tan-qiu-noji-shu",
    },
    {
      date: "2026-02-26",
      event: m.talkTimeline05EventTitle,
      title: m.talkTimeline05PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/xue-sheng-shi-dai-nire-zhong-sitakotoga-she-hui-ren-nojin-mosheng-kiteiruhua",
    },
    {
      date: "2026-02-28",
      event: m.talkTimeline04EventTitle,
      title: m.talkTimeline04PresentationTitle,
      url: "https://azukiazusa.dev/slides/react-tokyo-fes-2025.pdf",
    },
    {
      date: "2026-05-09",
      event: m.talkTimeline03EventTitle,
      title: m.talkTimeline03PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/hurontoendonoxiang-shou-gabian-watuta-aigajia-watutawebnoxin-siiintahuesushe-ji",
    },
    {
      date: "2026-07-16",
      event: m.talkTimeline02EventTitle,
      title: m.talkTimeline02PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/boisukautorurudememoriyasukiruwogai-shan-siyou",
    },
    {
      date: "2026-11-22",
      event: m.talkTimeline01EventTitle,
      title: m.talkTimeline01PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/slide-ca142a4a-9ec4-4750-91c1-07892c44a423",
    },
    {
      date: "2026-11-26",
      event: m.talkTimeline00EventTitle,
      title: m.talkTimeline00PresentationTitle,
      url: "https://speakerdeck.com/azukiazusa1/slide-efc59f7e-336f-4e6c-8919-27211ebc3d07",
    },
    {
      date: "2026-12-14",
      event: m.recap2026TalkLayerXEvent,
      title: m.recap2026TalkLayerXTitle,
      url: "https://speakerdeck.com/azukiazusa1/slide-d6333a95-4249-47fb-846d-f5f7147c4460",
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
