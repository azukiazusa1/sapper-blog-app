---
id: l11FZy4RRcD2zd_mob0nc
title: "ダークモードに対応していないサイトを Safari が自動で暗い配色に変換する Adaptive Dark Mode"
slug: "safari-adaptive-dark-mode"
about: "Safari 27.3 で導入された Adaptive Dark Mode は、ダークモードに対応していない明るい Web サイトを Safari が自動で暗い配色に変換する機能です。この記事では Adaptive Dark Mode の仕組みを説明し、Safari 27.4 で実際にどのように表示されるかを確認します。そのうえで WebKit の推奨事項を踏まえて、Web サイト側で取るべき対応方針をまとめます。"
createdAt: "2026-12-16T19:30+09:00"
updatedAt: "2026-12-16T19:30+09:00"
tags: ["CSS", "", "Safari"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/b4IMkjEn87HMu0RTDkMSb/d2c6cac037981e77598316c453e58f0f/satellite_jinkoueisei_6110-768x574.png"
  title: "人工衛星のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "ダーク用スタイルを用意していない明るい Web サイトで、Safari の Adaptive Dark Mode による自動変換を防ぎたい場合の指定として正しいものはどれですか？"
      answers:
        - text: "`<meta name=\"color-scheme\" content=\"light\">` を指定する"
          correct: false
          explanation: "`only` なしの `light` 単体の宣言はライト配色への対応を示すだけで、UA による自動変換の禁止にはなりません。記事の検証でも暗く変換されました。"
        - text: "`<meta name=\"color-scheme\" content=\"light only\">` または `:root { color-scheme: light only; }` を指定する"
          correct: true
          explanation: "`only` キーワードを付けることで自動変換をオプトアウトでき、Safari 27.3 beta 2 以降（正式版の Safari 27.3 を含む）でサポートされています。"
        - text: "`<meta name=\"color-scheme\" content=\"light dark\">` だけを追加し、ダーク用の CSS は書かない"
          correct: false
          explanation: "ダーク用スタイルがないまま `light dark` を宣言すると、ブラウザがデフォルトの背景色を暗くするため、暗い文字が背景に同化して読めなくなります。"
        - text: "JavaScript の `matchMedia(\"(prefers-color-scheme: dark)\")` で判定し、ページ読み込み後にスタイルを上書きする"
          correct: false
          explanation: "`prefers-color-scheme: dark` では OS がダークモードかどうかしかわからず、Adaptive Dark Mode の有効・無効をサイト側から検出することはできません。"
    - question: "Safari 27.4 の Adaptive Dark Mode を明るいサイトに適用したときの、要素ごとの挙動として記事の検証結果と一致するものはどれですか？"
      answers:
        - text: "`<canvas>` 要素に描画したグラフは、背景とラベル文字が自動的にダーク配色へ反転される"
          correct: false
          explanation: "`<canvas>` の内容は予測が難しいため変換対象外であり、記事の検証でも白い背景と黒いラベルのまま表示されました。"
        - text: "`mix-blend-mode: multiply` を指定した白背景の JPEG ロゴは、暗い背景になじんで透過したように表示される"
          correct: false
          explanation: "`mix-blend-mode` は変換後の色と組み合わさると意図しない見た目になるため無効化され、通常の白背景 JPEG と同じく白い四角のまま表示されました。"
        - text: "透過 PNG の黒ロゴは自動反転されて白く表示される一方、`<img>` で読み込んだ SVG は変換されない"
          correct: false
          explanation: "検証では逆の結果になり、黒い透過 PNG ロゴは反転されず暗い背景に同化して見えにくくなった一方、インライン SVG と `<img>` で読み込んだ SVG はどちらも明るく変換されました。"
        - text: "明るいベージュのカラー見本は暗いオリーブ色に変色するが、対象要素に `color-scheme: light only` を指定すると元の色が維持される"
          correct: true
          explanation: "記事の検証どおり、カラー見本の明るいベージュは暗く変換されますが、対象要素に `color-scheme: light only` を指定すると元のベージュをそのまま保てます。"
published: true
---
b> color-scheme

OS の外観をダークモードに設定していても、Web サイトがダークモードで表示されるかどうかはそのサイトがダークモードに対応しているかどうかに左右されます。ダークモードを愛用している人ならば、ネットサーフィン中に突然明るいサイトが現れて眩しさを感じた経験があるのではないでしょうか？Chrome の利用統計によると、ページの読み込みのうち約 [40%](https://chromestatus.com/metrics/feature/timeline/popularity/3580) はダークモードのユーザーによるものですが、ダークモードに対応しているページは約 [10%](https://chromestatus.com/metrics/feature/timeline/popularity/3707) にとどまっています。

2026 年 12 月 14 日に正式リリースされた [Safari 27.3](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/) では、Web 全体で一貫したダークモードの体験を提供するため [Adaptive Dark Mode](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)が導入されました。ユーザーが有効にすると、ダークモードに対応していない明るいサイトを Safari が暗い配色に変換して表示します。

サイト制作者の観点では何もしなくても自分のサイトの見た目が変わるため、どのような条件で、どの要素がどう変換されるのかを把握しておく必要があります。

この記事では Adaptive Dark Mode の仕組みを説明し、Safari 27.4 で実際にどのように表示されるかを確認します。そのうえで WebKit の推奨事項を踏まえて、Web サイト側で取るべき対応方針をまとめます。

## Adaptive Dark Mode とは

Adaptive Dark Mode は、ダークモードに対応していない明るいページを Safari が自動で暗い配色に変換して表示する機能です。システムの外観をダークにした状態で明るいサイトを開くと、Safari の上部に「すべてのウェブサイトで適応型ダークモードを試す」というバナーが表示されます。

バナー右側の「適応型ダークモードを試す…」をクリックすると、案内のダイアログが表示されます。

![Safari 27.4 で明るいページを開き、「適応型ダークモードを試す…」を選んだときに表示される案内ダイアログ](https://images.ctfassets.net/in6v9lxmm5c8/56nIekSdEEWyoza3W0Ckyb/529c7cd18f4e233a75f03715e8348f9f/safari-adaptive-dark-mode-1.jpg)

ダイアログで「試してみる」を選ぶとプレビューが適用され、バナーの「オンのままにする」を選ぶことで Adaptive Dark Mode が有効になります。有効・無効やサイトごとの設定は、macOS では「Safari」>「設定」>「ウェブサイト」>「適応型ダークモード」から、iOS や iPadOS ではページメニューや設定アプリの Safari 項目から切り替えられます。

![macOS 版 Safari の「設定」>「ウェブサイト」>「適応型ダークモード」の設定画面](https://images.ctfassets.net/in6v9lxmm5c8/1GEPpsoCoK9UAJqwdZOLHk/9814fec169ec12d560173f26bb64373e/safari-adaptive-dark-mode-2.png)

macOS の設定画面では、現在開いている Web サイトごとにオン・オフを切り替えられるほか、画面下部の「これ以外のウェブサイトでのデフォルト設定」で全体の動作を指定できます。

[WebKit の公式ブログ](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)では、変換の仕組みが次のように説明されています。

- 色相を保ったまま輝度を反転するカラーマトリクスを使い、明るい背景を暗く、暗い文字を明るくする
- 文字色は、背景とのコントラスト比が [WCAG の 4.5:1](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html) を満たすように調整する
- 明るい CSS グラデーションも暗く変換する
- 多くの画像はそのまま残す。SVG 画像は中身を解析して必要に応じて色を変換し、ビットマップ画像はピクセルのヒストグラムを分析して単純な白黒のロゴだけを反転する
- `mask` や `mix-blend-mode` は変換後の色と組み合わさると意図しない見た目になるため、場合によっては無効にする
- `<canvas>` の内容は予測が難しいため変換しない

変換は CSS のスタイルシートを書き換えるのではなく、WebKit のレンダリングエンジン内部で描画時に適用されます。そのため、サイト側の JavaScript からは変換後の色を読み取れません。

## 適用条件と仕様上の位置付け

Adaptive Dark Mode はすべてのページを一律に変換するわけではありません。WebKit の公式ブログによると、適用は以下の順で判定されます。

1. HTML の `<meta name="color-scheme" content="light dark">` か CSS の `color-scheme: light dark` でダークモード対応を宣言しているページは、何も変更しない
2. 上記の宣言がないページは、ページ内の色を解析して全体として明るいか暗いかを推定する
3. 暗い背景に明るい文字で構成されたページは、何も変更しない
4. 明るいページだけを暗く変換する

[`color-scheme`](https://developer.mozilla.org/ja/docs/Web/CSS/color-scheme) は、ページや要素がどの配色に対応しているかをブラウザに伝える CSS プロパティであり、`<meta>` 要素の `name` 属性の値としても使えます。`light dark` を指定すると、ブラウザはフォームコントロール、スクロールバー、デフォルトのページ背景色をユーザーの設定に合わせて暗くします。Adaptive Dark Mode はこの宣言を「サイト側が自前でダークモードを用意している」という合図として扱います。

ブラウザがページの配色を自動で上書きする挙動は、標準仕様の [CSS Color Adjustment Module Level 1](https://drafts.csswg.org/css-color-adjust-1/#color-scheme-override) でも規定されています。仕様では、ユーザーエージェント（UA）がページの配色を上書きする場合は輝度を反転するなどして自動調整を行うこと、具体的な調整方法は UA ごとに異なってよいことが定められています。

この自動上書きを拒否するためのキーワードが `only` です。先行する実装である Android 版 Chrome の [Auto Dark Theme](https://developer.chrome.com/blog/auto-dark-theme) でも、同じ `only` キーワードがオプトアウト手段として使われています。

:::note
仕様上の構文は `[ light | dark ]+ && only?` であり、`only` はキーワードの前後どちらに置いても構いません。
:::

```html
<meta name="color-scheme" content="light only">
```

```css
:root {
  color-scheme: light only;
}
```

:::info
`only` キーワードの位置付けについては標準化側で議論が残っています。2026 年 4 月には CSSWG で Tab Atkins 氏が、`only` キーワードと「上書きされる配色」の概念を仕様から削除する提案（[w3c/csswg-drafts#13855](https://github.com/w3c/csswg-drafts/issues/13855)）を提出しています。また、元々暗いデザインのページを自動ダーク化から守る方法も [w3c/csswg-drafts#13486](https://github.com/w3c/csswg-drafts/issues/13486) で議論されています。いずれも 2026 年 12 月時点で未解決のままです。
:::

## さまざまなケースで試してみた

ここからは、架空のベーカリーサイトをベースに条件を変えた検証ページを用意し、Safari 27.4 で Adaptive Dark Mode を有効にしたときの挙動をケース別に確認します。

### 1. 明るいサイト（宣言なし）での要素別の変化

まずは `color-scheme` を宣言していない一般的な明るいサイトで、どの要素がどのように変化するかを確認します。元のライト表示（左）と Adaptive Dark Mode 適用後（右）を並べて比較したのが次の画像です。

![明るいサイトの上部。左が元のライト表示、右が Adaptive Dark Mode 適用後](https://images.ctfassets.net/in6v9lxmm5c8/69ycEUqzEZZrXnhtn8m9D4/0e6ad83e31bd3c6c0d2450ef24131b2a/safari-adaptive-dark-mode-3.png)

要素ごとに次のような違いが観測できました。

- 背景・文字・ボタン: 白背景は暗いグレーへ、濃い文字は白に近い明るい色へ変換された。オレンジ色のボタン（`#e8590c`）は色相を保ったまま白文字とのコントラストが維持されている
- CSS グラデーション: ヒーロー領域の淡い暖色グラデーション（`#fff7ed` から `#ffedd5`）は、オレンジ寄りの色相を保った暗いブラウン系グラデーションに変換された
- 風景写真と画像上の文字: 夕焼けの写真自体は変換されず、画像の上に重ねた白文字キャプションもそのまま維持された
- ヘッダーの黒ロゴ（透過 PNG）: 左上の黒い透過 PNG ロゴは反転されず、暗いヘッダー背景に同化してほとんど読めなくなった
- 背景が白い商品画像（非透過の JPEG）: 下部カード内のパン画像（白背景の JPEG）はそのまま残るため、暗いカードの中で白い四角として目立っている

黒い透過 PNG のロゴをそのまま置いているサイトはロゴが背景に同化してしまう恐れがあるため、特に気にする必要がありそうです。

続いて、ページ中段に配置したタイル背景画像、SVG アイコン、白背景付きのロゴ、カラー見本の変化を、元のライト表示（左）と適用後（右）で比較します。

![タイル背景、SVG アイコン、白背景付きのロゴと mix-blend-mode、カラー見本の比較。左が元のライト表示、右が Adaptive Dark Mode 適用後](https://images.ctfassets.net/in6v9lxmm5c8/1DEC869SGJcFQGLMmtCKIC/0cf67f71f3a566efe0ccd5d9aee22635/safari-adaptive-dark-mode-4.png)

ここでも見落とせない挙動がいくつも確認できました。

- タイル背景画像: ドット柄のタイル画像を `background: url(...)` で敷いた「お知らせ」枠は、背景画像が明るいクリーム色のまま残った。一方で Safari がその背景の明るさを認識しているためか、枠内の文字色は白に反転せず黒のまま保たれており、文字の可読性自体は失われなかった。ただし暗いページの中でその領域だけ明るく浮いた見た目になる
- SVG アイコン: 左のインライン SVG と、右の `<img>` タグで読み込んだ外部 SVG の両方が明るい色に変換され、暗い背景でもはっきりと視認できた
- 白背景付きのロゴ: 「提携店」の 2 つのロゴは、左が通常の白背景 JPEG、右が白背景をなじませるためによく使われる `mix-blend-mode: multiply` を指定した同じ JPEG である。適用後は左右どちらも同じ白い四角のまま表示された。Safari が意図的に `mix-blend-mode` を無効化していることがわかる
- カラー見本: 「エコバッグのカラー」の 4 色のうち、ネイビー・ブラック・レッドは元の色に近いまま残ったが、左端の「ベージュ（`#f5f5dc`）」は暗いオリーブ色に変換された。明るい色を表現するカラー見本が別の色に見えてしまうため、EC サイトの商品カラー選択などでは重大な誤認につながる

最後に、ページ下部の `<canvas>` 要素で描いた棒グラフとネイティブフォームコントロールを確認します。

![Adaptive Dark Mode 適用後の canvas 要素とネイティブフォームコントロール](https://images.ctfassets.net/in6v9lxmm5c8/0zwprDtfDpSma0R0C9Ekg/ee79de187d838a72159db54c04e91ddb/safari-adaptive-dark-mode-5.png)

`<canvas>` の棒グラフは一切変換されず、白い背景と黒いラベルのまま表示されました。一方で下部のニュースレター欄にある `<input type="email">`、`<select>`、`<input type="checkbox">` といったネイティブフォームコントロールは暗い外観に自動で揃っています。

### 2. 元々暗いサイト（`color-scheme` 未宣言）

`color-scheme` を宣言せず、背景に `#0f172a`、文字に `#e2e8f0` を使った元々暗いデザインのページを表示してみましょう。

![元々暗いデザインのページを Adaptive Dark Mode 有効の Safari 27.4 で表示した結果](https://images.ctfassets.net/in6v9lxmm5c8/6WUTMf0hnA5b8UPKZTFxPd/28e4e8c708474b23bf3db6f30beb924f/safari-adaptive-dark-mode-6.png)

配色は一切変更されず、意図したネイビー系のダークデザインと白いロゴがそのまま維持されました。ページの色解析によって「すでに暗いページ」と判定されたためです。

### 3. `color-scheme` を宣言したサイト

ページ全体で自動変換を防ぎたい場合は、HTML で `<meta name="color-scheme" content="light only">` を指定するか、CSS で `:root { color-scheme: light only; }` を宣言します。

![color-scheme: light only を宣言した明るいページを Adaptive Dark Mode 有効の Safari 27.4 で表示した結果。元のライト表示がそのまま維持されている](https://images.ctfassets.net/in6v9lxmm5c8/4CoTLEFisj61DQlk74Q5Uo/7b6f4401edab5f674519c2853f98257b/safari-adaptive-dark-mode-7.png)

HTML と CSS のどちらで宣言しても Adaptive Dark Mode による変換は一切行われず、元のライト表示がそのまま維持されました。なお、`only` を付けずに `light` 単体で宣言した場合は自動変換を防げず暗く変換されます。

一方、「`color-scheme: light dark` を書けば自動変換を止められる」と考えてダーク用のスタイルを用意せずに `<meta name="color-scheme" content="light dark">` だけを宣言した場合は、次のような表示崩れが起こりえます。

![ダーク用スタイルがないまま color-scheme: light dark を宣言した結果。UA デフォルトの暗い背景に暗い文字が同化している](https://images.ctfassets.net/in6v9lxmm5c8/1XJZM1zCbPuBT7BdiNTVqn/3736ce3c84248254c6e4872eacebe298/safari-adaptive-dark-mode-8.png)

Adaptive Dark Mode は発動しませんが、代わりにブラウザがページデフォルトの背景色（`Canvas`）を黒系に切り替えます。その結果、背景色を明示していない領域では黒い背景に暗い見出し文字（「本日のおすすめ」）が同化してほとんど読めなくなりました。一方でヒーローやカードのように背景色を固定指定している部分は白いままで、黒と白がちぐはぐに混ざっています。ダーク用スタイルを用意していないサイトに、オプトアウト目的で `light dark` を指定してはいけません。

CSS の `color-scheme` はページ全体だけでなく、特定の要素単位でも機能します。たとえばページ全体は未宣言のまま、「会員ページ」ボックスに `color-scheme: light dark` と `light-dark()` を指定し、下段の「トートバッグのカラー」見本に `color-scheme: light only` を指定すると、次のように対象要素だけを個別に制御できます。

```css
.own-dark {
  color-scheme: light dark;
  background: light-dark(#ffffff, #1e1b4b);
  color: light-dark(#1f2937, #e0e7ff);
  border: 1px solid light-dark(#e5e7eb, #4338ca);
}

.keep-light {
  color-scheme: light only;
}
```

![要素単位で color-scheme を指定した結果。会員ページは自前のダーク配色、トートバッグのカラー見本は元のベージュが維持されている](https://images.ctfassets.net/in6v9lxmm5c8/43C6HRntFyzodDaowbfWP1/5a87c861b6195df84af19601d442084c/safari-adaptive-dark-mode-9.png)

ページ全体が Adaptive Dark Mode で暗く変換されている中でも、`color-scheme: light only` を付けた「トートバッグのカラー」見本は指定なしの「エコバッグのカラー」と違って元のベージュ（`#f5f5dc`）がそのまま保たれていることがわかります。

## サイト側から適用を検出できるのか

[WebKit の公式ブログ](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)では、ユーザーのプライバシー保護（フィンガープリンティング対策）の観点から、サイト側が Adaptive Dark Mode の適用を検出できないように設計していると明記されています。

実際に Adaptive Dark Mode によって背景が暗く変換されているページ上で、次の JavaScript を実行して確認してみましょう。

```js
console.log({
  bodyBg: getComputedStyle(document.body).backgroundColor,
  bodyColor: getComputedStyle(document.body).color,
  htmlColorScheme: getComputedStyle(document.documentElement).colorScheme,
  prefersDark: matchMedia("(prefers-color-scheme: dark)").matches,
});
```

Safari 27.4 で実行して確認すると以下のように、`getComputedStyle` は制作者が記述した元の値（白背景と濃いグレー文字）を返します。

```json
{
  "bodyBg": "rgb(255, 255, 255)",
  "bodyColor": "rgb(31, 41, 55)",
  "htmlColorScheme": "normal",
  "prefersDark": true
}
```

画面上では背景が暗く表示されているにもかかわらず、`getComputedStyle` の値は変換前のままで、ルート要素の `color-scheme` も `normal` のままです。`prefersDark` は `true` になっていますが、これは OS の外観がダークモードであることを示しているだけで、Adaptive Dark Mode が適用されているかどうかとは関係ありません。そのため、JavaScript で適用の有無を判定してスタイルを切り替えるといった対応はできません。

## Web サイトはどのような対応が必要か

ここまでの検証結果と WebKit のガイドラインを踏まえると、Web サイトが取るべき対応は現在の実装状況に応じて 4 つのパターンに整理できます。

| サイトの現状 | 起きやすい問題 | 推奨する対応 |
| --- | --- | --- |
| 自前のダークモードがある（OS 連動） | `color-scheme` 未宣言だと UA デフォルトの UI がちぐはぐになる、初回描画で白くちらつく | `<meta name="color-scheme" content="light dark">` と CSS の `color-scheme: light dark` を初期描画時から宣言する |
| 手動テーマ切替 UI がある（ライト / ダーク選択） | ライトを選択しても Adaptive Dark Mode で強制的に暗くなる | 現在の選択テーマに合わせて `color-scheme` を切り替える（ライト選択時は `light only`、ダーク選択時は `dark`） |
| ダークモード未対応だが自動変換に任せてよい | 透過 PNG の黒ロゴが背景に同化して読めなくなる、白背景付きの画像・タイル背景・`<canvas>`・カラー見本が浮く／変色する | ロゴ・アイコンを SVG 化し、背景は透過や CSS へ置き換える。カラー見本など変色させたくない要素だけ `color-scheme: light only` を付ける |
| ブランディングや色再現の都合でライト固定にしたい | 意図せず暗い配色へ変換される | `<meta name="color-scheme" content="light only">` または `:root { color-scheme: light only; }` でオプトアウトする |

それぞれの具体的な実装ポイントを確認します。

### 1. 自前のダークモードを持つサイト

すでに `@media (prefers-color-scheme: dark)` や `light-dark()` でダークモードを実装している場合は、HTML の `<head>` と CSS の `:root` で `color-scheme: light dark` を明示します。

```html
<head>
  <meta name="color-scheme" content="light dark">
</head>
```

```css
:root {
  color-scheme: light dark;
}
```

WebKit の公式ブログでは、`color-scheme` を JavaScript で後から注入するのではなく、HTML の `<head>` や CSS の `:root` / `body` で初期描画時から宣言することが推奨されています。初回レンダリング時にブラウザが正しく配色を判断でき、不要な再描画やちらつきを防げるためです。

### 2. 手動テーマ切替 UI（ライト / ダーク / システム）を持つサイト

サイト内にテーマ切替スイッチがある場合は、OS がダークモードの状態でユーザーが明示的に「ライト」を選んだときに Adaptive Dark Mode が介入しないよう、ルート要素の `color-scheme` をテーマ状態に連動させます。

```css
/* システム追従モード */
:root[data-theme="system"] {
  color-scheme: light dark;
}

/* ユーザーが明示的にライトを選択したとき */
:root[data-theme="light"] {
  color-scheme: light only;
}

/* ユーザーが明示的にダークを選択したとき */
:root[data-theme="dark"] {
  color-scheme: dark;
}
```

このようにライト選択時だけ `light only` を設定しておけば、OS がダークモードかつ Adaptive Dark Mode が有効な Safari ユーザーであっても、サイトの切替ボタンで意図どおりにライト表示へ戻せます。

### 3. ダークモード未対応で Adaptive Dark Mode に任せるサイト

当面は自前のダークモードを作る予定がなく、Adaptive Dark Mode の変換をそのまま受け入れる場合でも、次の 3 点を確認しておくと見た目の破綻を大きく減らせます。

- ロゴとアイコンをビットマップから SVG に置き換える: 今回の検証では黒い透過 PNG ロゴは反転されず背景に同化して見えにくくなった一方、インライン SVG と `<img src="...svg">` はどちらも自動で明るく変換された
- `mix-blend-mode` に頼った白背景のなじませ方をやめる: `mix-blend-mode: multiply` は Adaptive Dark Mode 下で無効化されるため、透過 PNG や SVG を使う
- カラー見本など正確な色が必要な要素だけ部分的にオプトアウトする: ページ全体を変えずに、対象要素だけへ `color-scheme: light only` を指定する

また、ページ内の一部の重要セクションだけ自前のダーク配色にしたい場合は、その要素に `color-scheme: light dark` と `light-dark()` を組み合わせることで部分対応もできます。

### 4. ページ全体をライトモードのまま維持したいサイト

デザイン要件やカラーマネジメントの都合で自動変換を避けたい場合は、`<meta name="color-scheme" content="light only">` または `:root { color-scheme: light only; }` を指定します。

```html
<head>
  <meta name="color-scheme" content="light only">
</head>
```

## まとめ

- Safari 27.3 で正式導入された Adaptive Dark Mode は、ダークモード対応を宣言していない明るいページを WebKit の描画時に自動で暗い配色へ変換する機能であり、デフォルトでは無効でユーザーが有効化した場合のみ動作する
- 適用判定では `color-scheme: light dark` の宣言有無が先に見られ、宣言がない場合はページ全体の明るさを推定して明るいページだけを変換する
- Safari 27.4 での検証では、背景・文字・グラデーション・SVG・ネイティブフォームは自然に変換された一方、黒い透過 PNG ロゴの視認性低下、白背景付きの画像や `<canvas>` が明るいまま、`mix-blend-mode: multiply` の無効化、変化してほしくない色の変色などが観測された
- プライバシー保護のため JavaScript の `getComputedStyle` や `matchMedia` からは Adaptive Dark Mode の適用有無を検出できず、スクリプトによる事後分岐はできない
- 自前ダークモードがあるサイトは初期描画時から `color-scheme: light dark` を宣言し、手動テーマ切替があるサイトはライト選択時に `color-scheme: light only` を設定する必要がある
- ダークモード未対応サイトでは、ロゴの SVG 化・背景画像の透過化・カラー見本などへの部分的な `color-scheme: light only` 適用、あるいはページ全体への `light only` 指定によって意図しない崩れを防げる

## 参考

- [Introducing Adaptive Dark Mode | WebKit](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)
- [WebKit Features for Safari 27.3 | WebKit](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/)
- [CSS Color Adjustment Module Level 1](https://drafts.csswg.org/css-color-adjust-1/)
- [HTML Living Standard - Meta extensions (`color-scheme`)](https://html.spec.whatwg.org/multipage/semantics.html#meta-color-scheme)
- [[css-color-adjust-1] Drop the `only` keyword and the concept of "overriding preference"? · Issue #13855 · w3c/csswg-drafts](https://github.com/w3c/csswg-drafts/issues/13855)
- [[css-color-adjust] Opt-out mechanism from auto dark/forced dark for dark-by-design pages in `<meta name="color-scheme">` · Issue #13486 · w3c/csswg-drafts](https://github.com/w3c/csswg-drafts/issues/13486)
- [Auto Dark Theme | Chrome for Developers](https://developer.chrome.com/blog/auto-dark-theme)
- [color-scheme - CSS | MDN](https://developer.mozilla.org/ja/docs/Web/CSS/color-scheme)
