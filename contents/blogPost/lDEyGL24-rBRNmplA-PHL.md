---
id: lDEyGL24-rBRNmplA-PHL
title: "Void の OGP 画像生成（void/image）を試してみた"
slug: "void-ogp-image-generation"
about: "Void 1.13 で導入された void/image は、Satori のような独自レイアウトエンジンではなく、ローカルでは Chromium、本番では Cloudflare Browser Run を使って HTML から PNG を生成します。この記事では `void/image` の基本的な使い方について紹介します。"
createdAt: "2026-12-05T20:18+09:00"
updatedAt: "2026-12-05T20:18+09:00"
tags: ["Void", "Cloudflare", "OGP"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/1HIukFhAWPHIIasuY1fKId/79ff5502b49673078339b25867dd265f/gyoza_21243-768x591.png"
  title: "餃子のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "`OgImageResponse` ではなく `renderOgImage()` を `await` して使うべき場面として、記事で挙げられているものはどれですか？"
      answers:
        - text: "本番環境で `Cache-Control: public, max-age=86400` を自動で付与したい場合"
          correct: false
          explanation: "本番環境で 24 時間のキャッシュヘッダーを自動付与するのは `OgImageResponse` です。`renderOgImage()` は生の PNG バイト列を返すため、ヘッダーは自分で設定します。"
        - text: "`1200 × 630` 以外のサイズ（正方形サムネイルなど）で画像を生成したい場合"
          correct: false
          explanation: "`OgImageResponse` でも第 2 引数に `{ width: 600, height: 600 }` のようにサイズを指定できます。"
        - text: "レンダリング失敗時にハンドラー内の `try / catch` でフォールバックを返したい場合や、生成した PNG バイト列をストレージへ保存したい場合"
          correct: true
          explanation: "記事のとおり、`OgImageResponse` はボディ読み出し時まで描画を遅延させるためハンドラー内で失敗を捕捉できません。事前レンダリングしてエラー制御や R2 保存を行いたい場合は `renderOgImage()` を `await` します。"
        - text: "`void/html` ではなく Hono JSX（`void/jsx`）でテンプレートを書きたい場合"
          correct: false
          explanation: "Hono JSX は `OgImageResponse` と `renderOgImage()` のどちらでも利用できます。"

published: true
---

SNS で記事やページを共有するときに表示される OGP（Open Graph Protocol）画像を動的に生成する方法には、大きく 2 つのアプローチがあります。1 つは Puppeteer や Playwright などのヘッドレスブラウザで HTML を描画してスクリーンショットを撮る方法です。ブラウザ標準の HTML / CSS やフォントをそのまま使える反面、Chromium バイナリの管理や起動コスト、サーバーレス環境での運用負荷が重くなりがちです。もう 1 つは Vercel の [Satori](https://github.com/vercel/satori) のように独自のレイアウトエンジンで HTML / CSS サブセットを SVG に変換して PNG 化する方法です。ブラウザ不要かつ高速に動く一方、Cloudflare Workers のようなエッジ環境では Wasm（WebAssembly）や SVG ラスタライザによる Worker サイズの肥大化、フォント、HTML / CSS の制約が設計上の課題になります。

Vite ベースのフルスタックツールキットである [Void](https://void.cloud) は、2026 年 12 月公開の `void@1.13.0` で動的画像生成モジュール `void/image` を追加しました。`void/image` は、Satori のような独自エンジンを Worker に同梱するのではなく、開発時はローカルの Chromium、本番時は Cloudflare のマネージド実行基盤である Cloudflare Browser Run にブラウザ描画を委ねるアプローチをデフォルトにしています。ヘッドレスブラウザの運用負荷をプラットフォーム側へ逃がしつつ、Worker を軽く保つ設計となっています。

<details>
<summary>設計の経緯</summary>

Void の [Issue #442](https://github.com/voidzero-dev/void/issues/442) では、当初 Satori ベースの `next/og` 互換 `void/og` が提案されました。続く [PR #688](https://github.com/voidzero-dev/void/pull/688) では一度 Rust/Wasm 製の描画エンジン [Takumi](https://takumi.kane.tw/docs/) で実装されましたが、Wasm を同梱すると Worker のバンドルサイズが約 159 KB（gzip 45 KB）から約 5 MB（gzip 2.4 MB）へ膨らみ、画像を生成しないルートの応答にも影響が出ることがベンチマークで判明しました。

OGP 画像の主な呼び出し元はユーザーではなく SNS クローラーであるため、50ms と 500ms の差よりもアプリ全体の Worker サイズと CPU 時間・メモリ消費を軽く保つほうが合理的と判断され、Browser Run がデフォルトになりました。Takumi などのブラウザを使用しないレンダラーは `renderer` オプションで差し替え可能です。

</details>

この記事では `void/image` の基本的な使い方について紹介します。

## Void の OGP 画像生成（`void/image`）の基本

`void/image` は、ルートハンドラーから HTML テンプレートや JSX を PNG 画像として返すためのモジュールです。汎用的な `ImageResponse` / `renderImage()` に加えて、OGP 画像向けのデフォルト設定を備えた `OgImageResponse` / `renderOgImage()` を提供しています。

### `OgImageResponse` で画像ルートを作る

記事ごとの OGP 画像を配信するには、`routes/og/[slug].ts` のような動的ルートから `OgImageResponse` を返します。サイズはデフォルトで `1200 × 630` ピクセルになり、レスポンスの `Content-Type` には `image/png` が設定されます。

```ts:routes/og/[slug].ts {2-3,13-18}
import { defineHandler } from "void";
import { html } from "void/html";
import { OgImageResponse } from "void/image";
import { getPost } from "../../src/posts.ts";

export const GET = defineHandler(async (c) => {
  const slug = c.req.param("slug");
  const post = slug && (await getPost(slug));
  if (!post) {
    return c.notFound();
  }

  return new OgImageResponse(
    html`<article style="height: 100%; padding: 80px; background: #0f172a; color: white">
      <h1 style="font-size: 72px">${post.title}</h1>
      <p style="font-size: 36px">${post.author}</p>
    </article>`,
  );
});
```

注目すべき点は、マークアップに文字列ではなく `void/html`（Hono の `html` ヘルパーを再エクスポートしたもの）を使っている点です。`void/image` は文字列をそのまま渡すと `TypeError` を投げて拒否します。`html` タグまたは後述する Hono JSX を使うことで、`${post.title}` のような埋め込み値がデフォルトで HTML エスケープされ、意図しないタグ挿入や外部画像リクエストを防ぎます。

サイズを変更したい場合は、第 2 引数で `width` と `height` を指定します。

```ts
return new OgImageResponse(content, {
  width: 600,
  height: 600,
});
```

### ページの `<head>` に `og:image` を設定する

作成した画像ルートを各ページに紐付けるには、Pages モードの `.server.ts` で `defineHead()` を使ってメタタグを返します。

```ts:pages/posts/[slug].server.ts {14-17}
import { defineHead } from "void";

interface Props {
  post: { title: string; slug: string; description: string; author: string };
}

export const head = defineHead<Props>((c, { post }) => ({
  title: post.title,
  meta: [
    { property: "og:type", content: "article" },
    { property: "og:title", content: post.title },
    { property: "og:description", content: post.description },
    { property: "og:url", content: c.req.url },
    { property: "og:image", content: `/og/${encodeURIComponent(post.slug)}` },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: `${post.title} by ${post.author}` },
    { name: "twitter:card", content: "summary_large_image" },
  ],
}));
```

リクエスト時に描画されるページでは、`og:image` や `twitter:image` に `/og/...` のような相対パスを書いても、Void がリクエストのオリジンを使って絶対 URL へ展開します。ただし、ビルド時に静的生成するプリレンダリングページではリクエストが存在しないため、`https://example.com/og/...` のように完全な URL を直接指定する必要があります。また、SNS クローラーが認証なしで取得できるよう、OGP 画像ルートは未ログインでもアクセス可能にする必要があります。

### Hono JSX でテンプレートを書く

ファイル先頭に `/** @jsxImportSource void/jsx */` を記述すると、Hono JSX でテンプレートを書けます（TypeScript の型チェックには `tsconfig.json` で `"jsx": "react-jsx"` を有効にする必要があります）。`html` タグ関数を使わずに直接 JSX を書いている点に注目してください。

```tsx:routes/og/[slug].tsx {1,13-27}
/** @jsxImportSource void/jsx */
import { defineHandler } from "void";
import { OgImageResponse } from "void/image";
import { getPost } from "../../src/posts.ts";

export const GET = defineHandler(async (c) => {
  const slug = c.req.param("slug");
  const post = slug ? await getPost(slug) : undefined;
  if (!post) {
    return c.notFound();
  }

  return new OgImageResponse(
    <article
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        height: "100%",
        padding: "72px",
        background: "#0f172a",
        color: "#f8fafc",
      }}
    >
      <h1 style={{ margin: 0, fontSize: "64px", lineHeight: 1.3 }}>{post.title}</h1>
      <p style={{ margin: 0, fontSize: "30px", color: "#94a3b8" }}>@{post.author}</p>
    </article>,
  );
});
```

`void/html` と同様に、JSX の埋め込み値（`{post.title}` など）もデフォルトでエスケープされます。

### `renderOgImage()` による事前レンダリング

`OgImageResponse` と `renderOgImage()` には実行タイミングの違いがあります。`OgImageResponse` は `Response` のサブクラスであり、内部で `ReadableStream` を返すことで、ハンドラーがレスポンスを返してボディが読み出されるまで描画を遅延させます。そのため、レンダリング中の失敗をハンドラー内の `try / catch` で捕捉して別レスポンスへ差し替えることはできません。

レンダリング失敗時にフォールバックを返したい場合や、生成した PNG バイト列を R2 などのストレージへ保存したい場合は、`renderOgImage()` を `await` します。次のコードは `renderOgImage()` を `try / catch` で囲み、失敗時に 503 を返す例です。

```tsx:routes/og-jsx/[slug].tsx {3,14-33}
/** @jsxImportSource void/jsx */
import { defineHandler } from "void";
import { renderOgImage } from "void/image";
import { getPost } from "../../src/posts.ts";

export const GET = defineHandler(async (c) => {
  const slug = c.req.param("slug");
  const post = slug ? getPost(slug) : undefined;
  if (!post) {
    return c.notFound();
  }

  try {
    const png = await renderOgImage(
      <article
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "100%",
          padding: "72px",
          background: "#0f172a",
          color: "#f8fafc",
        }}
      >
        <h1 style={{ margin: 0, fontSize: "64px", lineHeight: 1.3 }}>{post.title}</h1>
        <p style={{ margin: 0, fontSize: "30px", color: "#94a3b8" }}>@{post.author}</p>
      </article>,
      {
        lang: "ja",
        font: ["Noto Sans CJK JP", "Roboto", "Noto Color Emoji", "sans-serif"],
      },
    );

    return new Response(png, {
      headers: {
        "content-type": "image/png",
        "cache-control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("OGP image render failed:", error);
    return c.text("Failed to render image", 503);
  }
});
```

`renderOgImage()` は `Promise<Uint8Array<ArrayBuffer>>` を返します。ヘッダー送出前にレンダリング完了を待つため、失敗時のフォールバック制御が可能です。一方、生のバイト列を返す API なので、`Response` を組み立てるときに `content-type` と `cache-control` は自分で設定する必要があります。

### キャッシュの挙動

`OgImageResponse` は、次の 2 つの条件をどちらも満たすときに `Cache-Control: public, max-age=86400`（24 時間）を自動で設定します。

- 開発サーバー以外（`import.meta.env.DEV` が `true` でない環境）で動いている
- `headers` オプションで `cache-control` を指定していない

つまり `npm run dev` の開発サーバーでは付与されず、`cache-control` を自分で指定した場合はその値がそのまま使われます。キャッシュ期間を変えたい場合は、次のように `headers` で指定します。

```ts
return new OgImageResponse(content, {
  headers: { "cache-control": "public, max-age=3600" },
});
```

同じ URL への繰り返しアクセスで毎回ブラウザ描画が走らないようエッジ側でキャッシュしたい場合は、`void.config.ts` の `routing.revalidate` を使います。クエリパラメータで画像を変える場合は `routing.revalidateQueryAllowlist`（`{ "/og/*": ["param"] }` 形式）にパラメータ名を列挙します。

```ts:void.config.ts {4-6}
import { defineConfig } from "void/config";

export default defineConfig({
  routing: {
    revalidate: { "/og/*": 86400 },
  },
});
```

ただし SNS 側のクローラーは `max-age` より長く画像をキャッシュすることがあるため、キャッシュ期間を短くしても即座に反映されるとは限りません。変更をキャッシュを待たずに反映させたい場合は、画像 URL 自体を変更して `og:image` を更新する必要があります。

!> 2026 年 12 月現在、Browser Run は Workers Free プランでも利用できますが、ブラウザの利用時間は 1 日 10 分まで、Quick Actions のリクエストは 10 秒に 1 回までに制限されています。Workers Paid プランでは月 10 時間まで料金に含まれ、超過分は 1 時間あたり $0.09 で課金されます。Quick Actions のリクエストは 1 秒あたり 30 回までです。上限を超えると HTTP 429 が返り、画像の生成に失敗します。最新の制限と料金は [Limits](https://developers.cloudflare.com/browser-run/limits/) と [Pricing](https://developers.cloudflare.com/browser-run/pricing/) を確認してください。

## ローカルと Cloudflare 本番で動かして確認する

ここからは、実際に最小構成の Void アプリを作成し、ローカル（macOS 上の Chromium）と Cloudflare Workers 本番（Browser Run）の両方で OGP 画像を生成して挙動を確かめます。

### プロジェクト設定と `compatibility_date`

Browser Run の Quick Actions を Worker バインディングから利用するには、Worker の `compatibility_date` が `2026-03-24` 以降である必要があります。既存の Void プロジェクトで古い日付を固定している場合は、`void.config.ts` を更新しておきます。

```ts:void.config.ts {4-6}
import { defineConfig } from "void/config";

export default defineConfig({
  worker: {
    compatibility_date: "2026-03-24",
  },
});
```

`vite.config.ts` は `voidPlugin()` だけを登録する最小構成です。

```ts:vite.config.ts
import { defineConfig } from "vite";
import { voidPlugin } from "void";

export default defineConfig({
  plugins: [voidPlugin()],
});
```

### OGP ルートを実装する

テスト用の記事を `src/posts.ts` に定義します。`getPost()` で記事情報を取得できるようにしておきます。

```ts:src/posts.ts
export interface Post {
  slug: string;
  title: string;
  author: string;
  category: string;
  publishedAt: string;
}

const posts: Record<string, Post> = {
  "void-ogp": {
    slug: "void-ogp",
    title: "Void の OGP 画像生成と Satori との違い",
    author: "azukiazusa",
    category: "WEB DEVELOPMENT",
    publishedAt: "2026-12-05",
  },
  "browser-run": {
    slug: "browser-run",
    title: "Cloudflare Browser Run で HTML から PNG を生成する 🖼️",
    author: "azukiazusa",
    category: "CLOUDFLARE",
    publishedAt: "2026-12-05",
  },
};

export function getPost(slug: string): Post | undefined {
  return posts[slug];
}
```

続いて `routes/og/[slug].ts` を作成します。CSS Grid と `linear-gradient` に加えて、`writing-mode: vertical-rl` を使った縦書きラベルを配置し、フォントはプリインストール済みの `Noto Sans CJK JP` と `Noto Color Emoji` を指定します。実際のブラウザで描画するので CSS の制約がないのが利点です。

```ts:routes/og/[slug].ts {41-48,60-63}
import { defineHandler } from "void";
import { html } from "void/html";
import { OgImageResponse } from "void/image";
import { getPost } from "../../src/posts.ts";

export const GET = defineHandler((c) => {
  const slug = c.req.param("slug");
  const post = slug ? getPost(slug) : undefined;
  if (!post) {
    return c.notFound();
  }

  return new OgImageResponse(
    html`<style>
        .card {
          display: grid;
          grid-template-columns: 1fr auto;
          height: 100%;
          padding: 64px 72px;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          color: #f8fafc;
        }
        .main {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding-right: 48px;
        }
        .title {
          margin: 0;
          font-size: 62px;
          line-height: 1.3;
          font-weight: 700;
        }
        .meta {
          display: flex;
          gap: 24px;
          font-size: 28px;
          color: #94a3b8;
        }
        .side {
          writing-mode: vertical-rl;
          border-left: 2px solid #334155;
          padding-left: 32px;
          font-size: 24px;
          letter-spacing: 0.2em;
          color: #38bdf8;
        }
      </style>
      <article class="card">
        <div class="main">
          <h1 class="title">${post.title}</h1>
          <div class="meta">
            <span>@${post.author}</span>
            <span>${post.publishedAt}</span>
          </div>
        </div>
        <aside class="side">${post.category}</aside>
      </article>`,
    {
      lang: "ja",
      font: ["Noto Sans CJK JP", "Roboto", "Noto Color Emoji", "sans-serif"],
    },
  );
});
```

### ビルド出力とリソース推論を確認する

このプロジェクト（先ほどの `routes/og-jsx/[slug].tsx` も含む）をビルドすると、全 11 チャンクの合計は約 112 kB（gzip 合計約 42 kB）でした。主なチャンクの出力は次のとおりです。

```text
# ...（他の小さなチャンクは省略）
.cloudflare/output/v1/workers/default/bundle/assets/browser-run-DoPvyKwY-cfeBuev9.js   4.94 kB │ gzip:  2.45 kB
.cloudflare/output/v1/workers/default/bundle/assets/image-vvPlXgMR.js                 35.09 kB │ gzip: 12.52 kB
.cloudflare/output/v1/workers/default/bundle/index.js                                 49.82 kB │ gzip: 17.39 kB
✓ built in 47ms
```

生成された `.cloudflare/output/v1/workers/default/worker.config.json` から主要項目を抜粋すると、`wrangler.jsonc` を一切書いていないにもかかわらず、`env` に `BROWSER` バインディングが自動追加されていました。

```json:worker.config.json {4-7}
{
  "name": "void-ogp-image-generation",
  "compatibilityDate": "2026-03-24",
  "env": {
    "BROWSER": { "type": "browser" },
    "ASSETS": { "type": "assets" }
  }
}
```

### ローカル開発サーバーでの挙動

`npm run dev` で開発サーバーを起動して `/og/void-ogp` にアクセスすると、以下のような PNG 画像が返ってきます。

![](https://images.ctfassets.net/in6v9lxmm5c8/6CuSdjhHF8X6PUSQLMkJdO/868d6ee9b18ec8ec134136dad259f5e5/void-ogp-image-generation-1.png)

ローカルでは Miniflare が Browser Run をエミュレートしており、初回の画像生成時にローカル実行用の Chromium（`chrome-headless-shell`）を自動でダウンロードします。そのため初回のリクエストはダウンロードが終わるまでレスポンスが返らず、時間がかかります。2 回目以降はダウンロード済みの Chromium が使われます。

開発環境で `OgImageResponse` が返したヘッダーを確認すると、`content-type: image/png` と `transfer-encoding: chunked` が自動で付与されていることがわかります。なおローカル開発サーバーでは `cache-control` は付与されません。

### Cloudflare 本番デプロイと Browser Run での実測

`npx void deploy --platform cloudflare` を実行すると、そのまま Cloudflare Workers へデプロイが完了します。本番環境では `cache-control: public, max-age=86400` が自動付与されることが確認できました。

OGP 画像も確かに生成されていることがわかりますね。

![Cloudflare Browser Run で生成された日本語・絵文字・縦書きラベル入りの 1200 × 630 OGP 画像](https://images.ctfassets.net/in6v9lxmm5c8/4EKMcdOlAZRg0VgyGTBhVb/17c71448950a9e62dd975163d6e3f082/void-ogp-image-generation-2.png)

Cloudflare のコンソールで Browser Run の実行ログを確認すると `Screenshot` Action が実行されていることがわかります。

![](https://images.ctfassets.net/in6v9lxmm5c8/27zbHKQW4DgMmkfcGgAD3g/7b9045468153d1bd5abd7270a8c97c24/void-ogp-image-generation-3.png)

## まとめ

- Void 1.13 で追加された `void/image` は Satori のような独自レイアウトエンジンを Worker に同梱するのではなく、開発時はローカル Chromium、本番時は Cloudflare Browser Run へ描画をオフロードする設計を採用している
- `void/image` を import するだけで `BROWSER` バインディングが自動推論される
- `OgImageResponse` は `1200 × 630` の PNG を遅延レンダリングし、開発サーバー以外では `cache-control` を指定しない限り `Cache-Control: public, max-age=86400` を付与する。失敗時のフォールバック制御やバイト列の保存が必要な場合は `renderOgImage()` を `await` する

## 参考

- [Open Graph Images | Void](https://void.cloud/guide/og-images)
- [Image Generation | Void](https://void.cloud/guide/image-generation)
- [HTML Templates | Void](https://void.cloud/reference/api/html)
- [Head | Void](https://void.cloud/guide/pages-routing/head)
- [voidzero-dev/void PR #688: feat(void): add ImageResponse for Open Graph images in void/og](https://github.com/voidzero-dev/void/pull/688)
- [voidzero-dev/void Issue #442: `next/og` compatible function built on Satori](https://github.com/voidzero-dev/void/issues/442)
- [Limits | Cloudflare Browser Run](https://developers.cloudflare.com/browser-run/limits/)
- [Pricing | Cloudflare Browser Run](https://developers.cloudflare.com/browser-run/pricing/)
- [Supported fonts | Cloudflare Browser Run](https://developers.cloudflare.com/browser-run/reference/supported-fonts/)
