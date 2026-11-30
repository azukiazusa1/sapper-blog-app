/**
 * 2026 Factory Report の数値。
 *
 * 記事数・文字数・タグ・工場ラインのカードは
 * `contents/blogPost/*.md`（英語訳の `en/` は除く、`published: true`、
 * `createdAt` が 2026 年）から集計した実数。
 * 文字数は空白と改行を除いた長さで、`npm run recap` と同じ計算。
 *
 * 登壇は `TalkTimelines.svelte` / `messages/ja.json` の 2026 年分。
 * 集計できないものだけ `placeholder: true` と `// TODO: placeholder`。
 */

export interface FactoryJob {
  /** 画面上のレーンカード ID。GitHub の Issue 番号ではない。 */
  boardId: string;
  title: string;
  /** 先頭スラッシュ付き。末尾スラッシュはサイトの trailingSlash に合わせる。 */
  href: string;
  createdAt: string;
  tag: string;
}

export interface PopularPostPlaceholder {
  title: string;
  href: string;
  /** TODO: placeholder — Google Analytics の年間 page views に差し替える */
  views: number;
  placeholder: true;
}

export interface Talk {
  eventDate: string;
  eventTitle: string;
  presentationTitle: string;
  presentationLink: string;
  description: string;
  /** タイトルや資料 URL がまだ無い登壇 */
  placeholder?: boolean;
}

export interface TagCount {
  name: string;
  count: number;
}

export const recap2026 = {
  totalPosts: 126,
  totalCharacters: 1_461_522,
  topTags: [
    { name: "AI", count: 27 },
    { name: "claude-code", count: 22 },
    { name: "MCP", count: 17 },
    { name: "CSS", count: 17 },
    { name: "HTML", count: 11 },
  ] satisfies TagCount[],
  /**
   * ライン再生用。年間の全記事ではなく、月が散らばる 8 本。
   * カウンタの着地は totalPosts / topTags / placeholders.shortsCount。
   */
  factoryJobs: [
    {
      boardId: "LINE-01",
      title:
        "Figma MCP でデザインシステムを提供して AI コーディングエージェントに一貫したフロントエンドコードを書かせる",
      href: "/blog/using-figma-mcp-to-provide-design-system-for-ai-coding-agents/",
      createdAt: "2026-01-03",
      tag: "MCP",
    },
    {
      boardId: "LINE-02",
      title:
        "大規模にエージェントを構築する Claude Managed Agents を試してみた",
      href: "/blog/claude-managed-agents/",
      createdAt: "2026-04-09",
      tag: "claude-code",
    },
    {
      boardId: "LINE-03",
      title: "事前に定義した UI を AI に生成させる json-render を試してみた",
      href: "/blog/json-render/",
      createdAt: "2026-04-25",
      tag: "Generative UI",
    },
    {
      boardId: "LINE-04",
      title: "Generative UI のためのフレームワーク OpenUI",
      href: "/blog/openui-framework-for-generative-ui/",
      createdAt: "2026-05-16",
      tag: "Generative UI",
    },
    {
      boardId: "LINE-05",
      title: "AI エージェントフレームワーク Flue を試してみた",
      href: "/blog/ai-agent-framework-flue/",
      createdAt: "2026-06-27",
      tag: "AI",
    },
    {
      boardId: "LINE-06",
      title: "CSS Grid Lanes で Masonry レイアウトを実装する",
      href: "/blog/css-grid-lanes/",
      createdAt: "2026-07-26",
      tag: "CSS",
    },
    {
      boardId: "LINE-07",
      title:
        "Modern Web Guidance 1.0 の legacy-scan で既存アプリを AI エージェントにモダナイズさせる",
      href: "/blog/modern-web-guidance-legacy-scan/",
      createdAt: "2026-11-23",
      tag: "AI",
    },
    {
      boardId: "LINE-08",
      title: "ソフトウェアファクトリーを構築する Mastra Factory を試してみた",
      href: "/blog/mastra-factory-software-factory/",
      createdAt: "2026-11-29",
      tag: "AI",
    },
  ] satisfies FactoryJob[],
  talks: [
    {
      eventDate: "2026-01-18",
      eventTitle:
        "登壇前夜 「技術に取り残される」 不安への処方箋 -エキスパートとしてのキャリア-",
      presentationTitle: "習慣とAIと環境 — 技術探求を続ける3つの鍵",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/xi-guan-toaitohuan-jing-ji-shu-tan-qiu-wosok-keru3tunojian",
      description:
        "習慣化の仕組み、AI を補助にした技術記事の書き方、自己ラベリングから環境へ。技術探求を続ける3つの鍵。",
    },
    {
      eventDate: "2026-01-22",
      eventTitle: "Hatena Engineer Seminar #36 プロダクトを支えるAI編",
      presentationTitle:
        "AI によるインシデント初動調査の自動化を行う AI インシデントコマンダーを作った話",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/ai-niyoruinsidentochu-dong-diao-cha-nozi-dong-hua-woxing-u-ai-insidentokomandawozuo-tutahua",
      description:
        "Mackerel の障害対応で、Mastra 上の複数エージェントがログとメトリクスの初動調査を分担する仕組み。",
    },
    {
      eventDate: "2026-02-12",
      eventTitle: "技育CAMPアカデミア",
      presentationTitle: "探求の技術 なぜ新しい技術を学び続けるのか",
      presentationLink: "https://speakerdeck.com/azukiazusa1/tan-qiu-noji-shu",
      description:
        "毎週の執筆と読書から、新しい技術をアウトプットに変える手順を共有した回。",
    },
    {
      eventDate: "2026-02-26",
      eventTitle: "KMC交流会 LT",
      presentationTitle: "学生時代に熱中したことが、社会人の今も生きている話",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/xue-sheng-shi-dai-nire-zhong-sitakotoga-she-hui-ren-nojin-mosheng-kiteiruhua",
      description:
        "麻雀で覚えた上達の型が、社会人のプログラミング学習にもそのまま残っているという話。",
    },
    {
      eventDate: "2026-02-28",
      eventTitle: "React Tokyo Fes 2025",
      presentationTitle:
        "コーディングエージェントにフロントエンドを書かせるとき、フィードバックはどのように与えるか？",
      presentationLink:
        "https://azukiazusa.dev/slides/react-tokyo-fes-2025.pdf",
      description:
        "フロントエンドは実行結果が返りにくい。エージェントへのフィードバックループをどう閉じるか。",
    },
    {
      eventDate: "2026-05-09",
      eventTitle: "フロントエンドカンファレンス名古屋 2026",
      presentationTitle:
        "フロントエンドの相手が変わった - AIが加わったWebの新しいインターフェース設計",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/hurontoendonoxiang-shou-gabian-watuta-aigajia-watutawebnoxin-siiintahuesushe-ji",
      description:
        "AI は Web の出力者になり、消費者にもなった。インターフェースの相手が増えた年の整理。",
    },
    {
      eventDate: "2026-07-16",
      eventTitle: "リファクタリングのためのトークン節約術",
      presentationTitle: "ボーイスカウトルールでメモリやスキルを改善しよう",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/boisukautorurudememoriyasukiruwogai-shan-siyou",
      description:
        "日常のタスクのついでに、エージェントのメモリとスキルを少しずつ良くしていく話。",
    },
    {
      eventDate: "2026-11-22",
      eventTitle: "JSConf JP 2026",
      presentationTitle:
        "ワークフローからハーネスへ — Web フレームワークの作者たちが AI エージェントに向かう理由",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/slide-ca142a4a-9ec4-4750-91c1-07892c44a423",
      description:
        "Gatsby、Next.js、Astro の作り手がエージェントフレームワークへ移った理由。",
    },
    {
      eventDate: "2026-11-26",
      eventTitle: "Dev's Garden「Jev活用の最前線」",
      presentationTitle: "Jev で実現する Generative UI",
      presentationLink:
        "https://speakerdeck.com/azukiazusa1/slide-efc59f7e-336f-4e6c-8919-27211ebc3d07",
      description:
        "UI を生成させず、デザインシステムの候補から選ばせる。Jev と Generative UI。",
    },
    {
      eventDate: "2026-12-14",
      eventTitle: "LayerX Web Frontend Night",
      // TODO: placeholder — 発表タイトルと資料 URL は未公開。日付は 2026-12-14。
      presentationTitle: "",
      presentationLink: "",
      description: "",
      placeholder: true,
    },
  ] satisfies Talk[],
  placeholders: {
    // TODO: placeholder — Contentful の short を 2026 年で集計して差し替える。
    shortsCount: 36,
    // TODO: placeholder — 閲覧数も並びも Analytics 未接続。タイトルと URL だけ実在の記事。
    popularPosts: [
      {
        title: "ソフトウェアファクトリーを構築する Mastra Factory を試してみた",
        href: "/blog/mastra-factory-software-factory/",
        views: 10000,
        placeholder: true,
      },
      {
        title:
          "eve 1.0 のフレームワーク統合で Web アプリと AI エージェントを一体開発する",
        href: "/blog/eve-framework-integration/",
        views: 8000,
        placeholder: true,
      },
      {
        title:
          "Figma MCP でデザインシステムを提供して AI コーディングエージェントに一貫したフロントエンドコードを書かせる",
        href: "/blog/using-figma-mcp-to-provide-design-system-for-ai-coding-agents/",
        views: 6000,
        placeholder: true,
      },
    ] satisfies PopularPostPlaceholder[],
  },
};

export const confirmedTalkCount = recap2026.talks.filter(
  (talk) => !talk.placeholder,
).length;

/** 合計が total になるように parts 個へ割り、端数は先頭に載せる。 */
export function distribute(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.floor(total / parts);
  const extra = total % parts;
  return Array.from(
    { length: parts },
    (_, index) => base + (index < extra ? 1 : 0),
  );
}
