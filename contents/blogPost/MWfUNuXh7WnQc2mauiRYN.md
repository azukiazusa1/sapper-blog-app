---
id: MWfUNuXh7WnQc2mauiRYN
title: "HTML の `<menuitem>`・`<menubar>`・`<menulist>` でアプリケーションメニューを宣言的に実装する"
slug: "html-menu-elements"
about: "HTML Menu Elements は `<menubar>`・`<menulist>`・`<submenu>`・`<menuitem>`・`<menuitemcheckbox>`・`<menuitemradio>` の 6 要素でアプリケーションメニューを宣言的に実装する提案です。この記事では、既存の `<menu>` 要素や廃止された旧 `<menuitem>` との違いを整理したうえで、6 要素の基本構造について紹介します。"
createdAt: "2027-01-02T11:37+09:00"
updatedAt: "2027-01-02T11:37+09:00"
tags: ["HTML", "アクセシビリティ"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/35BtIiyg4f0Kt1RSx2FB4o/844fd76a236db4b24059678ecd550fd0/ozouni_shouyu_15837-768x768.png"
  title: "御雑煮のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "`<submenu>` と `<menulist>` の基本的な仕組みについて、正しい記述はどれですか？"
      answers:
        - text: "サブメニューを開くには `<menuitem>` へ `command=\"toggle-menu\"` と `commandfor` による ID 参照を指定する必要がある"
          correct: false
          explanation: "現行仕様では `<submenu>` によるネスト構造へ改められています。"
        - text: "`<menulist>` をポップオーバーとして動作させるには、必ず `popover=\"auto\"` 属性を明示的に記述する必要がある"
          correct: false
          explanation: "`<menulist>` は `popover` 属性を書かなくてもデフォルトで `popover=\"auto\"` と同等のポップオーバーとして動作します。"
        - text: "`<submenu>` はデフォルトで `display: contents` が適用され、サブメニューを開く `<menuitem>` と子メニューの `<menulist>` を 1 組にまとめる"
          correct: true
          explanation: "記事で説明しているとおり、`<submenu>` はレイアウト上の余分なボックスを作らずに起動元の `<menuitem>` と子 `<menulist>` の関係を表現します。"
        - text: "`<submenu>` はページ内に常時表示される横並びのトップレベルメニューバーを表す要素である"
          correct: false
          explanation: "ページ内に常時表示する横並びのメニューバーは `<menubar>` の役割です。"
    - question: "`<menuitemradio>` の排他グループと状態管理の仕組みとして正しいものはどれですか？"
      answers:
        - text: "排他グループは最も近い祖先要素（`<fieldset>`・`<menulist>`・`<menubar>`）で決まり、初期状態は `defaultchecked` 属性、現在状態は `checked` プロパティで扱う"
          correct: true
          explanation: "記事で説明しているとおり、`<menuitemradio>` は最も近い祖先要素単位で排他制御され、初期値は `defaultchecked` 属性、現在の状態は HTML 属性へ反映されない `checked` プロパティで扱います。"
        - text: "`<input type=\"radio\">` と同じように、共通の `name` 属性を付けた `<menuitemradio>` 同士が排他グループになる"
          correct: false
          explanation: "`<menuitemradio>` は `name` 属性ではなく、最も近い祖先要素（`<fieldset>`・`<menulist>`・`<menubar>`）でグループ化されます。"
        - text: "`checked` プロパティの値を変更すると、HTML の `checked` 属性にも自動的に反映される"
          correct: false
          explanation: "`checked` プロパティは HTML 属性へは反映されず、初期値用の HTML 属性は `defaultchecked` として分離されています。"
        - text: "`<menulist>` 内にラジオグループが 1 つしかない場合でも、必ず `<fieldset>` で囲まないと排他選択が機能しない"
          correct: false
          explanation: "1 つの `<menulist>` 内にラジオグループが 1 つだけなら `<fieldset>` は省略できます。`<fieldset>` は複数グループを分けたい場合や `<legend>` で見出しを付けたい場合に使います。"

published: true
---
!> 2027 年 1 月 2 日現在、HTML Menu Elements は WHATWG HTML で提案が Stage 3 に進み、[PR #12011](https://github.com/whatwg/html/pull/12011) で詳細レビュー中の機能です。Chrome 162 でのリリースが予定されており、この記事では Chrome Canary 162.0.8253.0 で動作を確認しました。Chrome Canary 162 ではフラグを有効にしなくても動作します。Firefox と Safari では未実装であり、仕様や細かな挙動は今後変更される可能性があります。

テキストエディタの「ファイル」「編集」「表示」のようなメニューバーや、ボタンから開くアクション一覧のドロップダウンは、Web アプリケーションで頻繁に実装される UI です。これらをアクセシブルに実装しようとすると、[ARIA Authoring Practices Guide（APG）の Menu and Menubar パターン](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)に沿った要件を JavaScript と CSS で組み立てる必要があるのですが、その実装は複雑になりがちです。

- `menubar`・`menu`・`menuitem`・`menuitemcheckbox`・`menuitemradio` の ARIA ロールと、`aria-expanded`・`aria-checked`・`aria-haspopup` の状態同期
- `Tab` キーの単一タブストップ化、矢印キーによる項目移動と折り返し、`Escape` キーで 1 階層ずつ閉じる処理
- サブメニューの開閉管理、外側クリックでメニューを閉じる処理、画面端に収まるポップアップ配置

こうした課題をネイティブの HTML 要素で解決するため、Open UI Community Group と WHATWG で策定が進んでいるのが [Menu Elements 提案](https://open-ui.org/components/menu.explainer/)です。`<menubar>`・`<menulist>`・`<submenu>`・`<menuitem>`・`<menuitemcheckbox>`・`<menuitemradio>` の 6 つの要素を導入し、[Popover API](https://azukiazusa.dev/blog/popover-api/) や [CSS Anchor Positioning](https://azukiazusa.dev/blog/css-anchor-positioning/) の土台の上でアプリケーションメニューを宣言的に記述できます。

この記事では、既存の `<menu>` 要素や廃止された旧 `<menuitem>` との違いを整理したうえで、6 要素の基本構造について紹介します。

## 既存の `<menu>`・旧 `<menuitem>`・`<select>` との違い

HTML には以前から `<menu>` 要素が存在し、HTML 5.1 には `<menuitem>` 要素も定義されていました。新しく 6 つの要素が追加される背景には、既存要素との役割の違いと互換性の制約があります。

- 既存の `<menu>` 要素: 仕様上はコマンドのツールバーを表す要素とされているが、暗黙の ARIA ロールは `list` であり、実質的には `<ul>` の別名として使われている（詳細は [Scott O'Hara 氏の解説](https://www.scottohara.me/blog/2021/10/21/menu.html)を参照）。既存サイトとの互換性を壊さないため `<menu>` の挙動は変更せず、新しい要素群を導入する方針が選ばれた
- 旧 HTML 5.1 の `<menuitem>` 要素: かつて `<menu type="context">` と組み合わせてブラウザの右クリックメニューへ項目を追加する仕様が存在した。しかし Firefox 以外のブラウザで実装が進まず、2017 年に HTML 標準から削除された（[whatwg/html#2742](https://github.com/whatwg/html/pull/2742)）。今回の提案では、OS のコンテキストメニュー拡張ではなく、ページ内のアプリケーションメニュー項目として `<menuitem>` というタグ名が再定義されている
- `<select>` 要素: フォームに関連付き、選択した `<option>` の値を保持して送信するコントロール。Menu Elements はコマンドを実行するための仕組みであり、フォームに関連付かない要素として意図的に設計されている

## 6 つの要素の役割と基本構造

Menu Elements 提案で導入される 6 つの要素は、それぞれ次の役割を持ちます。

- `<menubar>`: ページ内に常時表示する横並びのメニューバーコンテナ
- `<menulist>`: ボタンやメニュー項目から開くポップアップ形式のメニュー一覧
- `<submenu>`: サブメニューを開く `<menuitem>` と、その中身の `<menulist>` を 1 組にまとめるラッパー
- `<menuitem>`: コマンドを実行したりサブメニューを開いたりする通常のメニュー項目
- `<menuitemcheckbox>`: オン・オフを切り替えられるチェックボックス型のメニュー項目
- `<menuitemradio>`: 同一グループ内で 1 つだけ選択できるラジオボタン型のメニュー項目

### メニューバーとドロップダウンの基本

まずは `<menubar>`・`<submenu>`・`<menuitem>`・`<menulist>` を組み合わせた最小のメニューバーを見てみます。

```html
<menubar aria-label="アプリケーションメニュー">
  <submenu>
    <menuitem>ファイル</menuitem>
    <menulist>
      <menuitem>新規作成</menuitem>
      <menuitem>保存</menuitem>
    </menulist>
  </submenu>
  <submenu>
    <menuitem>編集</menuitem>
    <menulist>
      <menuitem>切り取り</menuitem>
      <menuitem>コピー</menuitem>
    </menulist>
  </submenu>
</menubar>
```

「ファイル」をクリックした表示が次のスクリーンショットです。

![Chrome Canary 162 で最小のメニューバーからファイルメニューを開いた表示](https://images.ctfassets.net/in6v9lxmm5c8/56hCfJ5YXaaXemaBcwf4za/17cf88422c2d7769abd822194d243d09/html-menu-elements-1.png)

このマークアップだけで、次のような振る舞いがブラウザ標準で組み込まれます。

- `<menubar>` は子項目を横並びで表示する
- `<submenu>` にはデフォルトで `display: contents` が適用されるため、レイアウト上の余分なボックスを作らずにサブメニューを開く `<menuitem>` と子メニューの `<menulist>` を関連付ける
- `<menulist>` は `popover` 属性を書かなくてもデフォルトで `popover="auto"` と同等のポップオーバーとして動作し、CSS Anchor Positioning によって起動元の `<menuitem>` を基準に配置される
- `<menulist>` 内のサブメニューを持たない `<menuitem>` や `<menuitemradio>` をクリックまたは `Enter` / `Space` キーで実行すると、マウスクリック時だけでなくキーボード操作時にも `click` イベントが発火し、開いているメニューが最も外側の階層まですべて自動で閉じる。`<menuitemcheckbox>` は実行してもメニューが開いたままになり、続けて別の項目を切り替えられる

:::info
2026 年前半までのドラフトでは、`<menuitem command="toggle-menu" commandfor="file-menu">` のように ID 参照で `<menulist>` と紐づける構文が検討されていました。しかし [WHATWG #11729](https://github.com/whatwg/html/issues/11729) や [Open UI #1456](https://github.com/openui/open-ui/issues/1456) で、HTML の階層構造と噛み合わずイベント委譲やポインター処理が複雑になるという趣旨の指摘が挙がり、既存の宣言的な UI ライブラリの慣例も踏まえて現在の `<submenu>` によるネスト構造へ改められました。
:::

### `<menuitem>` でのコマンド実行と `<button>` からの起動

通常の `<menuitem>` に対する処理は、親の `<menubar>` や各 `<menuitem>` での `click` リスナーで受け取れます。さらに `<menuitem>` は、別の要素の操作を HTML 属性だけで呼び出せる [Invoker Commands API](https://developer.mozilla.org/en-US/docs/Web/API/Invoker_Commands_API) の `command` 属性と `commandfor` 属性を備えており、`<dialog>` の表示などを JavaScript なしで書けます。

以下の例では、メニュー項目のクリックでモーダルダイアログを開きます。

```html {5-7}
<menubar aria-label="アプリケーションメニュー">
  <submenu>
    <menuitem>ファイル</menuitem>
    <menulist>
      <menuitem command="show-modal" commandfor="about-dialog">
        このアプリについて
      </menuitem>
    </menulist>
  </submenu>
</menubar>

<dialog id="about-dialog">
  <p>HTML Menu Elements の動作確認用ダイアログです。</p>
  <button command="close" commandfor="about-dialog">閉じる</button>
</dialog>
```

「このアプリについて」をクリックすると、開いていた `<menulist>` が閉じたうえで `<dialog>` がモーダル表示されました。

![Chrome Canary 162 でメニュー項目をクリックしてファイルメニューが閉じ、ダイアログがモーダル表示された状態](https://images.ctfassets.net/in6v9lxmm5c8/1FJzsCitgjJsHbgNAFkTQ0/81aa8efb9d8c4cdcd0046c0f160208c0/html-menu-elements-2.png)

また、`<menubar>` を置かずに、単独の `<button>` からドロップダウンメニューとして `<menulist>` を開く用途もサポートされています。この場合は `<button>` へ `command="toggle-popover"` と `commandfor` を指定します。

```html
<button command="toggle-popover" commandfor="actions-menu">操作</button>

<menulist id="actions-menu">
  <menuitem>複製</menuitem>
  <menuitem>名前を変更</menuitem>
  <hr />
  <menuitem>削除</menuitem>
</menulist>
```

「操作」ボタンをクリックすると、ボタンの直下に `<menulist>` がドロップダウンとして表示されます。

![Chrome Canary 162 で操作ボタンをクリックしてドロップダウンメニューを開いた表示](https://images.ctfassets.net/in6v9lxmm5c8/2zLFhCpGZGtqJ33qaxt2B7/baa8abc8181eddcada3c902f73a6986c/html-menu-elements-3.png)

このように `<button>` から `<menulist>` を参照すると、ボタンには暗黙的に `aria-haspopup="menu"` と開閉状態に応じた `aria-expanded` が付与されます。

## サブメニュー・チェック可能項目・グループ化

実際のアプリケーションメニューでは、多階層のサブメニュー、区切り線、無効項目、設定を切り替えるチェックボックス項目やラジオ項目が必要になります。

### サブメニューのネストと区切り線・無効項目

`<menulist>` の中にさらに `<submenu>` を入れると、2 階層以上のサブメニューを作成できます。項目の区切りには `<hr>`、実行できない項目には `disabled` 属性を使います。

```html
<menubar aria-label="アプリケーションメニュー">
  <submenu>
    <menuitem>ファイル</menuitem>
    <menulist>
      <menuitem>新規作成</menuitem>
      <submenu>
        <menuitem>最近開いたファイル</menuitem>
        <menulist>
          <menuitem>report.md</menuitem>
          <menuitem>notes.txt</menuitem>
          <hr />
          <menuitem>履歴をクリア</menuitem>
        </menulist>
      </submenu>
      <hr />
      <menuitem command="show-modal" commandfor="about-dialog">このアプリについて</menuitem>
      <menuitem disabled>印刷</menuitem>
    </menulist>
  </submenu>
</menubar>
```

「ファイル」から「最近開いたファイル」を開いた状態が次のスクリーンショットです。展開アイコン、サブメニューの横並び配置、区切り線、無効項目の見た目に注目してください。

![Chrome Canary 162 でファイルメニューと最近開いたファイルのサブメニューを開いた表示](https://images.ctfassets.net/in6v9lxmm5c8/2nzNmvrrejApqcvu3rplvP/a9f661ad23d38c75b591e9dd8cd97220/html-menu-elements-4.png)

「最近開いたファイル」の右端に展開アイコン（`▶`）が自動表示され、子 `<menulist>` が右隣に自動で配置されています。`<hr>` は水平の区切り線として描画され、`disabled` を付けた「印刷」はグレーアウトされました。

### `<menuitemcheckbox>`・`<menuitemradio>` と `<fieldset>` によるグループ化

設定のオン・オフを切り替える項目には `<menuitemcheckbox>`、複数候補から 1 つだけを選ぶ排他項目には `<menuitemradio>` を使います。初期状態で選択済みにしたい項目には `defaultchecked` 属性を付けます。

`<menuitemradio>` の排他グループは、`<input type="radio">` のような `name` 属性ではなく、最も近い祖先要素（`<fieldset>`・`<menulist>`・`<menubar>` のいずれか）によって決まります。そのため、1 つの `<menulist>` 内にラジオグループが 1 つだけなら `<fieldset>` は省略できます。複数のラジオグループを同じ `<menulist>` 内で分けたい場合や、`<legend>` でグループ見出しを付けたい場合に `<fieldset>` で囲みます。

```html
<menubar aria-label="アプリケーションメニュー">
  <submenu>
    <menuitem>表示</menuitem>
    <menulist>
      <fieldset>
        <legend>拡大率</legend>
        <menuitemradio>75%</menuitemradio>
        <menuitemradio defaultchecked>100%</menuitemradio>
        <menuitemradio>125%</menuitemradio>
      </fieldset>
      <hr />
      <fieldset>
        <legend>パネル</legend>
        <menuitemcheckbox defaultchecked>ルーラーを表示</menuitemcheckbox>
        <menuitemcheckbox>アウトラインを表示</menuitemcheckbox>
      </fieldset>
    </menulist>
  </submenu>
</menubar>
```

この「表示」メニューを開くと、`<legend>` の見出しと、`defaultchecked` を付けた項目のチェックマークを確認できます。

![Chrome Canary 162 で拡大率のラジオ項目とパネル表示のチェックボックス項目を含む表示メニューを開いた状態](https://images.ctfassets.net/in6v9lxmm5c8/2WnK4B3pu9YToVJ4rboa7J/77cf053a1341be96b8011d2fdf569faa/html-menu-elements-5.png)

`<fieldset>` 内の `<legend>` がグループ見出しとして描画され、`defaultchecked` を指定した「100%」と「ルーラーを表示」の左側にチェックマーク（`✓`）が表示されています。

### 状態の読み取りと `checked` イベント

`<menuitemcheckbox>` と `<menuitemradio>` の現在の選択状態は JavaScript の `checked` プロパティで取得・設定できます。`checked` プロパティは HTML 属性へは反映されず、初期値を持つ HTML 属性は `defaultchecked`（DOM プロパティは `defaultChecked`）として分離されています。

選択状態が変わったタイミングを監視するには `checked` イベントを使います。以下のコードは、チェックボックス項目とラジオ項目の変更を受け取る最小の例です。

```js
const items = document.querySelectorAll("menuitemcheckbox, menuitemradio");

for (const item of items) {
  item.addEventListener("checked", (event) => {
    const target = event.target;
    console.log(target.textContent.trim(), target.checked);
  });
}
```

## CSS でメニューをスタイリングする

Menu Elements は `<dialog>` 要素と同様に、OS 固有のネイティブな見た目ではなく最初から CSS でそのまま上書きしやすいシンプルなデフォルトスタイルを持つ設計になっています（[Open UI Explainer](https://open-ui.org/components/menu.explainer/#how-can-users-customize-the-ui-of-these-menu-elements-with-css)）。`<menubar>` や `<menulist>`、各メニュー項目に対して `background`・`border-radius`・`padding`・`box-shadow` などの通常の CSS プロパティをそのまま適用できます。

状態やアイコンの装飾には、次の疑似クラスと疑似要素を利用できます。

- `:checked`: チェック状態の `<menuitemcheckbox>`・`<menuitemradio>` に一致する
- `:open`: サブメニューを開いている状態の起動元 `<menuitem>` に一致する（開いている `<menulist>` 自体には `:open` ではなく、Popover API の `:popover-open` が一致する）
- `:disabled`: `disabled` 属性が付いたメニュー項目に一致する
- `::checkmark`: `<menuitemcheckbox>`・`<menuitemradio>` のチェックマーク記号
- `::expand-icon`: サブメニューを持つ `<menuitem>` の展開アイコン

実際にこれらのセレクタを使って、暗い背景のメニューバーとドロップダウンメニューをスタイリングする例を見てみます。まず対象となる HTML は次のとおりです。

```html
<menubar aria-label="アプリケーションメニュー">
  <submenu>
    <menuitem>表示</menuitem>
    <menulist>
      <submenu>
        <menuitem>テーマ</menuitem>
        <menulist>
          <menuitemradio defaultchecked>ライト</menuitemradio>
          <menuitemradio>ダーク</menuitemradio>
        </menulist>
      </submenu>
      <hr />
      <fieldset>
        <legend>パネル</legend>
        <menuitemcheckbox defaultchecked>ルーラーを表示</menuitemcheckbox>
        <menuitemcheckbox>アウトラインを表示</menuitemcheckbox>
      </fieldset>
      <hr />
      <menuitem disabled>プレゼンモード</menuitem>
    </menulist>
  </submenu>
  <submenu>
    <menuitem>編集</menuitem>
    <menulist>
      <menuitem>元に戻す</menuitem>
    </menulist>
  </submenu>
</menubar>
```

続いて、このマークアップに CSS を適用します。サブメニューを開いている項目の強調に `:open`、展開アイコンの色変更に `::expand-icon`、チェックボックスとラジオ項目の記号の出し分けに `::checkmark` を使っています。

```css {17, 38, 51-53, 61-63}
menubar {
  background: #1e293b;
  color: #f8fafc;
  border: none;
  border-radius: 10px;
  padding: 4px;
  gap: 4px;
}

menubar > submenu > menuitem {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 0.9rem;
}

menubar > submenu > menuitem:hover,
menubar > submenu > menuitem:open {
  background: #334155;
}

menulist {
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 6px;
  min-width: 210px;
  box-shadow: 0 10px 25px rgb(15 23 42 / 0.12);
}

menulist :is(menuitem, menuitemcheckbox, menuitemradio) {
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.9rem;
}

menulist :is(menuitem, menuitemcheckbox, menuitemradio):enabled:hover,
menulist menuitem:open {
  background: #eff6ff;
  color: #1d4ed8;
}

menulist menuitem:disabled {
  color: #94a3b8;
}

menuitem::expand-icon {
  color: #64748b;
}

menuitem:open::expand-icon {
  color: #1d4ed8;
}

menuitemcheckbox::checkmark,
menuitemradio::checkmark {
  color: #2563eb;
  font-weight: 700;
}

menuitemradio:checked::checkmark {
  content: "●" / "";
}

menulist legend {
  font-size: 0.75rem;
  font-weight: 600;
  color: #64748b;
  padding: 4px 10px;
}

menulist hr {
  border-color: #e2e8f0;
  margin: 4px 6px;
}
```

以下のように CSS が適用されていることを確認してください。

![Chrome Canary 162 で CSS を適用したメニューバーとサブメニュー、ラジオ・チェックボックス項目の表示](https://images.ctfassets.net/in6v9lxmm5c8/5pOGlZy7uuuLMYTMqdBXSG/9e5eb3675516777418b04b4cd2c5bdcd/html-menu-elements-6.png)

## キーボード操作とアクセシビリティの挙動

メニュー要素の Accessibility Tree を確認したところ、以下のようにマッピングされていました。

- `<menubar>`: `role="menubar"`、`orientation: horizontal`
- `<menulist>`: `role="menu"`、`orientation: vertical`。アクセシブル名は起動元の `<menuitem>` や `<button>` のラベル（例：「ファイル」「最近開いたファイル」「操作」）から自動で付与される
- `<menuitem>`: `role="menuitem"`。サブメニューを開く項目には `hasPopup: "menu"` と開閉に応じた `expanded: true / false` が自動で付く
- `<menuitemradio>` / `<menuitemcheckbox>`: それぞれ `role="menuitemradio"` / `role="menuitemcheckbox"` と `checked: "true" / "false"`
- `<fieldset>` と `<legend>`: `role="group"` と `<legend>` のテキストによるアクセシブル名（例：「拡大率」「パネル」）
- `<menulist>` を起動する単独の `<button>`: `role="button"` に加えて `hasPopup: "menu"` と `expanded: true / false`

`<menubar>` 自体にラベルを付けたい場合のみ、サンプルのように `aria-label` などを指定します。

キーボード操作では、APG の Menubar パターンに沿った次の挙動を確認できました。

- 単一タブストップ: `<menubar>` と配下の `<menulist>` は 1 つのタブストップにまとまる。開いた `<menulist>` 内の項目にフォーカスがある状態で `Tab` キーを押すと、`<menulist>` が閉じてページ上の次のフォーカス可能要素へ移動した
- 矢印キーでの移動と開き方によるフォーカス位置の違い: `<menubar>` 上では `ArrowLeft` / `ArrowRight` でトップレベル項目を移動し、`ArrowDown` で `<menulist>` を開くと先頭項目へフォーカスが移った。トップレベル項目の `<menulist>` を開いた状態で `ArrowLeft` / `ArrowRight` を押すと隣のメニューへ切り替わり、端の項目では反対側へ折り返した。ただし、サブメニューを持つ項目で `ArrowRight` を押した場合はそのサブメニューが開いた。一方、マウスクリックで `<menulist>` を開いたときは起動元の項目にフォーカスが残った
- 無効項目のスキップ: `<menulist>` 内で `ArrowDown` を押して項目を循環移動すると、`disabled` を付けた「印刷」はスキップされた
- `Escape` キーで 1 階層ずつ閉じる挙動: 2 階層（「ファイル」→「最近開いたファイル」）を開いた状態で `Escape` キーを 1 回押すと「最近開いたファイル」のサブメニューだけが閉じて起動元の「最近開いたファイル」へフォーカスが戻り、もう 1 回 `Escape` キーを押すと「ファイル」メニューが閉じて `<menubar>` の「ファイル」へフォーカスが戻った

## まとめ

- HTML Menu Elements は `<menubar>`・`<menulist>`・`<submenu>`・`<menuitem>`・`<menuitemcheckbox>`・`<menuitemradio>` の 6 要素でアプリケーションメニューを宣言的に実装する提案であり、既存の `<menu>` や廃止された旧 HTML 5.1 の `<menuitem>` とは異なる設計になっている
- `<menulist>` はデフォルトで `popover="auto"` と同等に動作し、`<submenu>` のネスト構造や単独の `<button command="toggle-popover" commandfor="...">` から起動できる
- `<menuitemcheckbox>` と `<menuitemradio>` は `defaultchecked` 属性で初期状態、`checked` プロパティと `checked` イベントで現在状態を扱い、ラジオの排他グループは最も近い祖先要素（`<fieldset>`・`<menulist>`・`<menubar>`）で決まる
- `menubar`・`menu`・`menuitem`・`menuitemcheckbox`・`menuitemradio` のロールやアクセシブル名が Accessibility Tree に反映されること、矢印キー移動・単一タブストップ・`Escape` キーで段階的に閉じる挙動を確認できた

## 参考

- [Menu Elements (Explainer) - Open UI](https://open-ui.org/components/menu.explainer/)
- [Introduce the new menu elements by domfarolino · Pull Request #12011 · whatwg/html](https://github.com/whatwg/html/pull/12011)
- [Menu elements proposal · Issue #11729 · whatwg/html](https://github.com/whatwg/html/issues/11729)
- [Menu elements - Chrome Platform Status](https://chromestatus.com/feature/5206029088063488)
- [Menu elements proposal · Issue #1317 · mozilla/standards-positions](https://github.com/mozilla/standards-positions/issues/1317)
- [Menu elements proposal · Issue #580 · WebKit/standards-positions](https://github.com/WebKit/standards-positions/issues/580)
- [add a feature for HTML menu elements · Issue #4731 · web-platform-dx/web-features](https://github.com/web-platform-dx/web-features/issues/4731)
- [Menu and Menubar Pattern | APG | WAI | W3C](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)
- [The HTML menu element - Scott O'Hara](https://www.scottohara.me/blog/2021/10/21/menu.html)
