---
marp: true
theme: azukiazusa
size: 16:9
description: AI がコードを書く時代フロントエンドの専門性はどこに宿るか
style: |
  section {
    font-size: 36px;
    line-height: 1.5;
  }

  .profile-card {
    font-size: 28px;
    line-height: 1.55;
  }

  .source {
    margin-top: 24px;
  }

  .diagram-wrap {
    margin-top: 16px;
    display: flex;
    justify-content: center;
  }

  .diagram-wrap svg {
    width: 100%;
    height: auto;
    max-height: 430px;
  }

  .placeholder {
    min-height: 340px;
    margin-top: 24px;
  }

  table {
    font-size: 30px;
    margin-top: 20px;
  }

  table tbody tr:nth-child(odd),
  table tbody tr:nth-child(even) {
    background: transparent;
  }

  table tbody tr:nth-child(even) {
    background: rgba(255, 255, 255, 0.03);
  }

  table td {
    color: var(--stone-200);
  }

  .refs li {
    font-size: 24px;
    line-height: 1.35;
    margin: 0.2em 0;
  }
---

<div class="hero">
  <div class="eyebrow">Redefining Boundaries - LayerX Web Frontend Night / 2026.12.14</div>
  <h1 class="title">AI がコードを書く時代<br />フロントエンドの専門性はどこに宿るか</h1>
  <div class="small muted">azukiazusa</div>
</div>

<!--
本日は「AI がコードを書く時代、フロントエンドの専門性はどこに宿るか」というタイトルでお話しします。
-->

---

## 自己紹介

<div class="columns">

<div class="card profile-card">

- **azukiazusa**
- Frontend Engineer
- https://azukiazusa.dev
- 週に 1 回、Web 開発と AI の記事を書いています
- FE（フロントエンド | ファイアーエムブレム）が好き

</div>

<div class="center">

![w:280](../mcp-server/images/azukiazusa.png)

</div>

</div>

<!--
簡単に自己紹介です。azukiazusa という名前で活動しています。
ブログで週に 1 回、Web 開発や AI コーディング周りの記事を書いています。
-->

---

# 今日言いたいこと

- AI 以前の常識をアンラーニングする
- AI への指示は人間が想像する範囲でしかできない
- チーム全体が AI と作れる土台を整えるのがエンジニアの役割

<!--
今日言いたいことを初めに言っておきます。
1 つ目は、AI 以前の常識をアンラーニングすることです。
2 つ目は、AI への指示は人間が想像する範囲でしかできないということです。
3 つ目は、チーム全体が AI と作れる土台を整えることがエンジニアの役割になる、ということです。

これらの 3 つのポイントを踏まえて見ていきましょう。
-->

---

<div class="hero">
  <div class="eyebrow">PART 1</div>
  <div class="huge">単体テストより<span class="accent">E2E</span></div>
</div>

<!--
最初は検証話ですね。
結論から言うと、AI 時代のフロントエンドでは単体テストよりも E2E が検証の主役になると考えています。
-->

---

<div class="hero">
  <div class="huge">ボトルネックは書くことから<br><span class="accent">検証</span>へ移った</div>
  <div>AI の検証結果をどう人間が信頼するか？</div>
</div>

<!--
まず今日の話の前提です。
コーディングエージェントの普及で、コードを書くスピードは劇的に上がりました。
今は AI が高速にコードを生成するため、「動くか確かめる」工程がボトルネックになっています。全差分を人間が読んで品質を守るという前提自体が崩れています。
この変化を受けて、検証結果をどう人間が信頼するかどうかが重要になってきているわけですね。
-->

---

## テスト戦略はピラミッド → トロフィー → *砂時計型* へ？

<div class="diagram-wrap">
<svg viewBox="0 0 1120 390" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="テストピラミッドからテスティングトロフィー、AI 時代の砂時計型（独自のモデル）への変遷">
  <g>
    <text x="165" y="34" fill="#a8a29e" font-size="26" font-weight="700" text-anchor="middle">ピラミッド</text>
    <polygon points="165,64 110,140 220,140" fill="#1c1917" stroke="#57534e" stroke-width="2"/>
    <text x="165" y="122" fill="#a8a29e" font-size="22" font-weight="600" text-anchor="middle">E2E</text>
    <polygon points="110,146 60,224 270,224 220,146" fill="#292524" stroke="#57534e" stroke-width="2"/>
    <text x="165" y="194" fill="#d6d3d1" font-size="22" font-weight="600" text-anchor="middle">Integration</text>
    <polygon points="60,230 15,314 315,314 270,230" fill="#292524" stroke="#78716c" stroke-width="2"/>
    <text x="165" y="282" fill="#e7e5e4" font-size="24" font-weight="700" text-anchor="middle">Unit</text>
    <text x="165" y="356" fill="#a8a29e" font-size="22" text-anchor="middle">単体で代替</text>
  </g>
  <text x="355" y="198" fill="#78716c" font-size="36" text-anchor="middle">→</text>
  <g>
    <text x="555" y="34" fill="#a8a29e" font-size="26" font-weight="700" text-anchor="middle">トロフィー</text>
    <rect x="495" y="64" width="120" height="48" rx="6" fill="#1c1917" stroke="#57534e" stroke-width="2"/>
    <text x="555" y="96" fill="#a8a29e" font-size="22" font-weight="600" text-anchor="middle">E2E</text>
    <polygon points="420,118 690,118 640,214 470,214" fill="#292524" stroke="#78716c" stroke-width="2"/>
    <text x="555" y="176" fill="#e7e5e4" font-size="24" font-weight="700" text-anchor="middle">Integration</text>
    <rect x="505" y="220" width="100" height="44" rx="4" fill="#1c1917" stroke="#57534e" stroke-width="2"/>
    <text x="555" y="250" fill="#a8a29e" font-size="22" font-weight="600" text-anchor="middle">Unit</text>
    <rect x="455" y="270" width="200" height="44" rx="6" fill="#292524" stroke="#57534e" stroke-width="2"/>
    <text x="555" y="300" fill="#d6d3d1" font-size="22" font-weight="600" text-anchor="middle">Static</text>
    <text x="555" y="356" fill="#a8a29e" font-size="22" text-anchor="middle">統合が主役</text>
  </g>
  <text x="745" y="198" fill="#a8a29e" font-size="36" text-anchor="middle">→</text>
  <g>
    <text x="945" y="34" fill="#ffffff" font-size="26" font-weight="800" text-anchor="middle">砂時計型</text>
    <polygon points="775,64 1115,64 1035,162 855,162" fill="#292524" stroke="#fafaf9" stroke-width="2.5"/>
    <text x="945" y="114" fill="#ffffff" font-size="22" font-weight="800" text-anchor="middle">E2E</text>
    <rect x="865" y="168" width="160" height="48" rx="6" fill="#1c1917" stroke="#78716c" stroke-width="2"/>
    <text x="945" y="200" fill="#d6d3d1" font-size="22" font-weight="600" text-anchor="middle">Unit</text>
    <polygon points="855,222 1035,222 1115,314 775,314" fill="#292524" stroke="#fafaf9" stroke-width="2.5"/>
    <text x="945" y="280" fill="#ffffff" font-size="22" font-weight="800" text-anchor="middle">Static（型・Lint）</text>
    <text x="945" y="356" fill="#fafaf9" font-size="22" font-weight="600" text-anchor="middle">Static と E2E の二本柱</text>
  </g>
</svg>
</div>

<div class="small muted source">参考: <a href="https://www.mountaingoatsoftware.com/blog/the-forgotten-layer-of-the-test-automation-pyramid">Test Pyramid</a> / <a href="https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications">Testing Trophy</a> / <a href="https://testing.googleblog.com/2020/11/fixing-test-hourglass.html">Fixing a Test Hourglass</a></div>

<!--
従来のテスト戦略を振り返ってみます。
まずテストピラミッドでは、ブラウザを使う E2E は遅くて高価なので最小限にし、単体テストを厚く書くのが定石でした。
次にフロントエンドでは Kent C. Dodds が提唱したテスティングトロフィーが広まり、JSDOM 上の統合テストを主役にする戦略がコスパ最良とされてきました。
そして今の AI 時代には砂時計型のテスト戦略が主流になるのではないかと考えています。
この図では、高速な型検査や・Lint による静的解析を土台に、AI が自律で回せるブラウザの E2E を厚くしています。
E2E を厚くする形は、従来のピラミッド型の時代から見れば明確なアンチパターンとして扱われていたものなんですよね。
-->

---

## 単体テスト通過 ≠ 機能が動くことの保証

- モック前提では実際の挙動とズレる
- 崩れや重なりはブラウザでないと分からない
- AI はテストを甘くして通すこともある

<div class="small muted source">参考: <a href="https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/">Addy Osmani「How the Claude Code team thinks about verification」(2026)</a></div>

<!--
AI が書くコードを信頼できるかという観点で言えば、単体テストの通過は機能が動くことを保証しません。
CSS の崩れや z-index の重なりのように実際のブラウザで動かさないとわからないことは多くありますし、後 IntersectionObserver のように jsdom では実装されていないブラウザ API も結構多いですよね。
後これを経験したことある人も多いと思うんですけど、AI 単体テストを通すこと自体を目的とした結果結果テストそのものを甘くしてしまうことってよくありますよね。
-->

---

## E2E は脆くてコストが高いから変わりつつある

- エージェントに依頼することで安価にテストを実行できる
- E2E は機能全体が動くかの二択で AI にごまかされにくい
- 実装のたびに AI が確かめるなら、CI で毎回回さなくてもいい？

<!--
E2E テストは脆くてコストが高い、というのは私たちが長く信じてきた常識でした。
これまでの E2E は、セレクタが変わっただけで壊れるものが多かったと思います。AI はブラウザの操作が得意なので、厳密にセレクタを定義しなくてもよしなに動かしてくれますし、結構操作速度も速いんですよね。

E2E テストは機能全体が動くかの二択なので、AI にテスト結果をごまかされにくいというのが最大の利点です。

また、CI で E2E を回すとメンテナンスのコストがかさみ、結局放置されがちという問題もありました。ソフトウェアファクトリーの考え方を取り入れて、実装のたびに AI が自律的に検証するのであれば、CI で毎回回すのではなく都度テストを生成させて回すという運用もあり得るのではないかと考えています。
-->

---

<div class="hero">
  <div class="huge">AI 以前の常識を<br><span class="accent">アンラーニング</span>する</div>
</div>

<!--
E2E テストを積極に取り入れていくという考えは、AI 以前の常識をアンラーニングすることが前提になります。
-->

---

## ブラウザは遅いという前提も疑う

<div class="columns" style="align-items: center; margin-top: 28px;">

<div>
  <img src="images/ypresto-the-cost-of-the-dom.jpg" alt="ypresto「The Cost of the DOM ― jsdom / happy-dom と Vitest Browser Mode の実行時間を分解する」(JSConf JP 2026)" style="width: 100%; height: auto; border: 1px solid var(--stone-700);" />
  <div class="small muted source"><a href="https://speakerdeck.com/ypresto/the-cost-of-the-dom">Speaker Deck: The Cost of the DOM</a></div>
</div>

<div>

- jsdom / happy-dom が速いという前提を疑う
- 実行時間を分解して実測
- Vitest Browser Mode は*思ったほど遅くない*

</div>

</div>

<!--
「前提を疑う」良い例として、ypresto さんの JSConf JP 2026 での発表を紹介します。
私たちはつい「jsdom や happy-dom のほうがブラウザより速いはずだ」という前提でテスト戦略を考えがちです。
この発表ではその前提を疑って実行時間を分解・計測し、Vitest の Browser Mode が思っていたほど遅くないことが紹介されています。
過去のイメージのまま選択肢を狭めていないか、自分たちの前提を疑い直す姿勢が今とても大事になっています。
-->

---

## 「無茶に見える検証」も AI は自律で進める

- 大規模リファクタの<strong>全画面 diff</strong> 検証も AI はツールを見つけて勝手に進めてくれた
- 自分の想像の範囲が AI のボトルネックになっていないか？

<!--
実体験を 1 つ紹介します。
フレームワークを入れ替えるみたいな大きめの UI リファクタリングをしたとき、対象となるすべての画面の diff を検証してくださいといった無茶振りみたいな依頼を AI に出したことがあります。
以前の感覚だと自動で全画面の見た目を毎回比較させるなんて無茶だし、時間がかかりすぎると思ってしまうんですが、今の AI に任せてみると、pixelmatch などの適切な画像差分ライブラリを自分で見つけ出し、比較スクリプトを組んで勝手に進めてくれました。

自分の想像の範囲が AI のボトルネックになっていないか、ということを常に意識することが大事だなと感じています。
-->

---

<div class="hero">
  <div class="eyebrow">PART 2</div>
  <div class="huge">フロントエンドの開発環境話題</div>
</div>

<!--
2 つ目はフロントエンドの開発環境づくりの話ですね、実例も交えつつ紹介しようと思います。
-->

---

<div class="hero">
  <div class="huge">AI が書く速さに比べて<br><span class="accent">起動と CI の待ち時間</span>がボトルネックに</div>
</div>

<!--
いま開発環境に求められていることを一言でいうと、これです。
AI がコードを書く速さに比べて、開発サーバーの起動や CI の待ち時間のほうが遅くなっています。
AI は書いて、動かして、確かめるというループを何度も回すので、そのたびに待ち時間がかかると全体のスピードは環境で決まってしまいます。
-->

---

## 前提: フロントエンドはマイクロサービスの一部として起動していた

- Scala バックエンドが返すテンプレート上に React を構築
- API を叩くには各サービスの起動が必要
- フロントエンド単独では起動できず、検証ループが遅い

<!--
私の現場の前提をお話しします。
フロントエンドは Scala のバックエンドが返すテンプレートの上に構築されていました。
画面を動かすにはマイクロサービスの API が必要で、それぞれのサービスを起動しなければなりません。
フロントエンド単独では起動できないので、検証ループが遅く、AI に任せるにも不便でした。
-->

---

## フロントエンドをバックエンドから切り離して起動できるようにした

- 開発環境用の HTML テンプレートを用意して Vite で起動
- API や認証をモックして AI が自律的に検証できるように

<!--
そこで最初に取り組んだのが、開発環境だけでもフロントエンドをバックエンドから切り離して起動できるようにする施策です。
まず開発環境用の HTML テンプレートを用意し、できる限りバックエンドが返すデータを再現しつつ、Vite でフロントエンド単独で起動できるようにしました。
さらに API や認証のモックを用意して、AI が自律的に検証できる環境を整えました。
-->

---

## MSW による API モック

- 複雑なデータの状態も即座に再現できる
- モックを書くコストはほぼゼロで、使い捨ててもいい
- とはいえ一度は実際に結合した環境で E2E を回す

<!--
API のモックには MSW を使っています。AI 以前から使っていましたが、今はさらに活躍の幅が広がっている気がします。
複雑なデータの状態も即座に再現できますし、AI がモックを書いてくれるのでコストはほぼゼロ、使い捨ててもいいというのが大きいです。
一方で、モックだけで済ませるのではなく、一度は実際に結合した環境での E2E テストも回す必要があるので、そのバランスは考える必要があります。
-->

---

<div class="hero">
  <div class="huge">プロンプトやスキルは陳腐化しうるが<br><span class="accent">環境の高速化</span>は無駄にならない</div>
</div>

<!--
環境を整える投資について、もう 1 つ大事だと思っていることがあります。
今のモデルの癖を補う細かい指示や、入り組んだエージェント制御のハーネスは、モデル自身の性能が向上することで陳腐化してしまう可能性があります。
一方で、開発環境の高速化は違います。モデルがどれだけ賢くなっても、無駄にはならないので、ここを積極的に投資していくのがいいなじゃないかなと思っています。
-->

---

## Vite+ スタックで検証ループを高速化する

- Webpack → Vite
- Jest → Vitest
- ESLint → Oxlint
- Prettier → Oxfmt
- tsc → tsgo

<!--
具体的には、Vite+ スタックを構成するツールに段階的に移行しています。
Rust 製の Oxlint と Oxfmt で、先ほどの砂時計型の土台である Static チェックを速くし、Vite と Vitest で起動とテストの待ち時間を減らします。
型チェックも tsgo に置き換えています。
-->

---

## ツールチェーンの Rust 化を AI が後押ししている

- Rust 製ツールによる高速化は AI 以前からの流れ
- AI で Rust のハードルが下がり、移行や改修が現実的に

<!--
ちょうど今、フロントエンドのツールチェーンでは Rust による高速化が大きく進んでいます。

この動き自体は AI 以前からありましたが AI の登場で Rust を読み書きするハードルが大きく下がり、大規模な移行や改修も現実的になっている段階だと思います。
-->

---

<div class="hero">
  <div class="huge">AI に任せられるなら<br><span class="accent">ライブラリやエコシステムの最新情報</span>を追わなくても良い？</div>
</div>

<!--
ここでよく出てくる疑問が「AI に任せられるなら、もうライブラリやエコシステムの最新情報を追わなくても良くない？」というものです。
私は逆だと考えています。
-->

---

<div class="hero">
  <div class="huge">知らないことは<br>AI に<span class="accent">指示できない</span></div>
  <div class="lead muted">専門性を持つ分野こそアンテナを張り続ける</div>
</div>

<!--
フロントエンドのツールチェーンが Rust でここまで高速化しているという流れを知らなければ、「ツールを置き換えて検証ループを高速化できる」ということ自体を想像できず、AI に指示することもできません。
AI に実装を任せる時代だからこそ、自分が専門性を持つ分野では常にアンテナを張り続ける価値があります。
-->

---

<div class="hero">
  <div class="eyebrow">PART 3</div>
  <div class="huge">チーム全体が AI と作れる<br><span class="accent">土台</span>をつくる</div>
</div>

<!--
最後のパートとして、チーム全体が AI と作れる土台をつくる話をします。
-->

---

## 切り離した環境はチームで共有する基盤になった

- ビルド後は単なる HTML なので、プロトタイプを共有しやすい
- PR ごとにプレビュー環境を自動で作れる
  - 同僚がシュッと S3 にアップロードするワークフローを作ってくれた

<!--
フロントエンドを切り離したことは、AI の検証だけでなく、チームにとっても思わぬメリットがありました。
フロントエンド単体ならビルド後は単なる HTML として扱えるので、プロトタイプを作って共有するのも簡単です。
PR ごとにプレビュー環境も自動で作れるようになりました。これは同僚がシュッと S3 にアップロードするワークフローを作ってくれたおかげです。
-->

---

## 非エンジニアも動くプロトタイプを作れるようにした

- プロトタイプなのでコードの品質はある程度妥協してもよい
- デザインシステムの基盤があったので、そこまで外れた UI にはならない
- `/prototype` スキルで画面を作り、そのまま共有できる

<!--
最近やった仕事の中でも、モック環境とデザインシステム、スキルを整え、デザイナーや PM などの非エンジニアが AI を使って動くプロトタイプを直接作れるようにしたのが良かったと思っています。
プロトタイプを作るだけならコードの品質はある程度妥協してもよいですし、本番のコード上のコンポーネントを使用して画面を構築できるので、そこまで外れた UI にはなりません。
`/prototype` スキルを呼ぶだけで画面を作れて、先ほどのプレビュー環境でそのまま共有できます。
-->

---

<div class="hero">
  <div class="huge">自分が速く書くことから<br><span class="accent">チーム全体が作れる土台</span>へ</div>
</div>

<!--
今までエンジニアが AI を使いこなすといえば、自分が速く書くことに注力するイメージでした。
しかし今ではチーム全体が AI を使って高速化する土台を整えることが求めらています。
-->

---

<div class="hero">
  <div class="huge">デザインハーネス</div>
</div>

<!--
チーム全体が高速化できる土台として、デザインハーネスの話題は欠かせないと思います。
-->

---

## デザインの制約を整備する

- セマンティックなトークンで使う色を決める
  - 以前は `var(--eee)` のような命名だった
- UI パーツはコンポーネント経由でしか使えないようにする
- デザインガイドラインのスキル

<!--
デザインハーネスとはいわば制約を与えることによって自由な選択肢から選ばせるのを避けることが目的なんですよね。


色のトークンは、以前は var(--eee) のように値そのものを表す命名でしたが、用途を表すセマンティックな名前に整理して、適切な場所で適切な色を使えるようにしました。
UI パーツはコンポーネント化し、コンポーネント以外からは使えないようにしています。コンポーネントかすることによって AI が意外と間違いやすい HTML や aria の属性の設定も自動で担保できます。
デザインガイドラインのスキルも整備しました。AI にデザインの意図を伝えるといったこともやったりしました。
-->

---

<div class="hero">
  <div class="huge">デザインハーネスがあれば完璧？</div>
</div>

<!--
では、デザインの制約を整えれば完璧かというと、そうではありません。
-->
---

<div class="statement">
デザインシステムのルールに従っているかは検証できるが <br />
ユーザーにとって良い体験になっているかは検証できない
</div>

<!--
トークンやコンポーネントのルールに従っているかどうかは、AI でも検証できます。
しかし、その UI が使いやすいか、ユーザーにとって良い体験になっているかは、ルールからは判断できません。ここは人が担う領域です。
-->

---

## 審美眼を磨きデザイナーと議論する

- 専門外の分野では、AI が量産するありがちな UI（Slop）に気付きにくい
- フロントエンド開発で身に付けた感覚を手放さない
- デザイナーを巻き込んで議論する

<!--
AI が作る UI は、もっともらしいけれどどこかで見たような、質の低いものになりがちです。いわゆる Slop です。
専門性を持たない分野では、こうした Slop に気が付きにくくなります。
フロントエンド開発の中で身に付けてきた感覚があるはずなので、それを手放さずに磨き続けること、そしてデザイナーを巻き込んで真面目に議論することが大事です。
-->

---

## 知らない言葉では AI に頼めない

<div class="columns" style="grid-template-columns: 1fr auto; gap: 56px; align-items: start; margin-top: 12px;">

<div>

### UX の言葉の例

- Optimistic UI
- Safe Triangle
- Empty state
- Async React

<div class="small muted source" style="margin-top: 48px;"><a href="https://x.com/poteto/status/2128224903812006072">lauren (@poteto) のポスト<br />(2026-12-03)</a></div>

</div>

<div>
  <img src="images/poteto-learn-new-words.png" alt="poteto さんのポスト「learn new words. you can only ask for what you can imagine」と、coyote time や optimistic UI などの言葉の一覧" style="display: block; width: auto; max-width: 100%; max-height: 500px; border: 1px solid var(--stone-700);" />
</div>

</div>

<!--
審美眼を磨くとは具体的にどういうことか。poteto さんのこのポストがわかりやすいと思っています。
「you can only ask for what you can imagine」、想像できるものしか頼めない、新しい言葉を学ぼう、というポストで、ゲームの手触りから UX、分散システムまで、さまざまな言葉が並んでいます。
Part 2 で「知らないことは AI に指示できない」という話をツールチェーンの例でしましたが、UX でもまったく同じです。左に挙げた 3 つは、曖昧な言い方の代わりに使える言葉の例です。
optimistic UI は、サーバーの応答を待たずに成功した前提で画面を先に更新し、失敗したら元に戻すパターンです。「保存が遅く感じる」と言うより、ずっと具体的に頼めます。
Safe Triangle は、メニューからサブメニューへ斜めにカーソルを動かしたとき、途中で別の項目を通ってもサブメニューが閉じないようにする三角形の領域です。名前を知らないと「なんかすぐ閉じる」としか言えません。
empty state は、データが 0 件のときに何を見せ、次に何をすればいいかを示す画面です。AI が作る UI でいちばん抜けやすいところでもあります。
言葉を知っていることは、そのまま AI に頼める範囲の広さになります。
-->

---

## まとめ

- AI 以前の常識をアンラーニングする
- AI への指示は人間が想像する範囲でしかできない
- チーム全体が AI と作れる土台を整えるのがエンジニアの役割

<!--
最後に今日のまとめです。冒頭でお伝えした 3 点に戻ります。
1 つ目は、AI 以前の常識をアンラーニングすることです。検証の境界では、単体テストより E2E が主役になり、かつての常識が通用しなくなっていることを見てきました。
2 つ目は、AI への指示は人間が想像する範囲でしかできないということです。無茶だという思い込みは AI の行動を狭めますし、Rust 化のようなエコシステムの流れを知らなければ指示もできません。だからこそ専門分野のアンテナは張り続ける必要があります。
3 つ目は、チーム全体が AI と作れる土台を整えるのがエンジニアの役割だということです。AI が自分で確かめられる環境に投資し、非エンジニアも含めたチームが AI と作れる基盤を用意する。そのうえで、使い心地やユーザー体験には人が向き合い続けます。
ありがとうございました。
-->

---

## 参考資料（Appendix）

<div class="refs">

- [Addy Osmani「How the Claude Code team thinks about verification」(2026)](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)
- [Mike Cohn「The Forgotten Layer of the Test Automation Pyramid」](https://www.mountaingoatsoftware.com/blog/the-forgotten-layer-of-the-test-automation-pyramid)
- [Kent C. Dodds「The Testing Trophy and Testing Classifications」](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- [Google Testing Blog「Fixing a Test Hourglass」(2020)](https://testing.googleblog.com/2020/11/fixing-test-hourglass.html)
- ypresto「The Cost of the DOM」(JSConf JP 2026): [トークページ](https://jsconf.jp/2026/ja/talks/ypresto) / [Speaker Deck](https://speakerdeck.com/ypresto/the-cost-of-the-dom)
- [MSW (Mock Service Worker)](https://mswjs.io/) / [Vite+](https://viteplus.dev/)
- [lauren (@poteto)「learn new words. you can only ask for what you can imagine」(2026-12-03)](https://x.com/poteto/status/2128224903812006072)

</div>

<!--
参考資料の一覧です。スライド公開後にリンクから参照いただけます。
-->
