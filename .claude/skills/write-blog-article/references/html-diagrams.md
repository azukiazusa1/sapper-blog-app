# HTML の図を埋め込む

概念の関係、処理のループ、状態の遷移のように、画像より HTML と SVG で描くほうが直しやすい図に使う。画面の見た目を示すだけならスクリーンショットを使う。

## 書き方

図の本体を `contents/embeds/<name>.html` に置き、本文には段落単独で次の 1 行を書く。

```markdown
html> <name>
```

ビルド時に `app/src/lib/server/remarkHtmlEmbed.ts` がこの行をファイルの中身に置き換える。Contentful に入るのはこの 1 行だけで、HTML は app のビルドに同梱される。そのため、図のファイルは記事と同じ PR に含める。

- 存在しない名前を書くとビルドが失敗する。`validate-article.mts` でも検出できる
- 英語ページは `<name>.en.html` を優先し、なければ日本語版を使う。英語版のファイルは `translate` スキルが作る
- 例: `contents/embeds/elm-architecture.html`（記事 `try-effect-ui`）

## 図のファイル

図は記事と同じ document に挿入される。iframe ではないので、サイトの CSS とテーマがそのまま効く。

- ルート要素を `<figure class="<name>">` にする。`<style>` は figure の中に置き、すべてのセレクタをこのクラスで始める
- 色は CSS 変数にまとめ、ダークモードは `html.dark .<name>` で上書きする。サイトの `--color-accent` と `--color-accent-light` を使える。記事に書いた Tailwind のクラスは生成されない
- `<script>` を書かない。インラインのスクリプトは、サイト内のページ遷移で来たときには実行されない。操作はラジオボタンと `:has(:checked)` のような CSS だけで作る
- 読者の操作なしに表示を切り替えない。トランジションは `prefers-reduced-motion: no-preference` の中に書く
- SVG には `role="img"` と `<title>` を付け、`<figcaption>` を置く。`id` には図の名前を前置する
- `<h2>`〜`<h4>`、`<img>`、`<pre>` を使わない。目次、クリックでの拡大、コピーボタンがサイト側で付く
- 本文幅は PC で約 630px、スマホで約 340px になる。小さい文字は `@container` で隠すなどして、340px でも読めるようにする
- ファイルは prettier で整形してよい。空行を入れても問題ない

## 本文との関係

Markdown 配信（`/blog/<slug>.md`）、`llms.txt`、RSS には `html> <name>` の行しか出ない。図だけで説明を完結させず、図が示す内容を本文にも書く。

## 確認

1. `npx tsx .claude/skills/write-blog-article/scripts/validate-article.mts contents/blogPost/<id>.md` で、参照先のファイルがあることを確認する
2. 組み込みブラウザで本番の既存記事を開き、`#contents .markdown-body` の先頭に図の HTML を差し込む。ライトモード、ダークモード、幅 340px、すべての操作を確かめる。開発サーバーはモックの記事を返すため、未公開の記事は表示できない
