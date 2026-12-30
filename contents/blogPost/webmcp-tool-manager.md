---
id: lXo-HoSG--Bo1MSxAXaqa
title: "WebMCP の ToolManager への移行と 3 つのインターフェースへの分離"
slug: "webmcp-tool-manager"
about: "WebMCP は 2026 年 12 月の仕様改定で、従来の document.modelContext を window.toolManager・ToolSource・Tool の 3 つのインターフェースへ分離しました。この記事では、`document.modelContext` から `window.toolManager` へ何が変わったのか、なぜこの形に再設計されたのかを紹介します。"
createdAt: "2026-12-30T15:16+09:00"
updatedAt: "2026-12-30T15:16+09:00"
tags: ["WebMCP", "Web API"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/7s4dSqXmdYiOLRE5hF2wwh/3b367b3505741172627649690e4125e7/roast-chicken_16160-768x591.png"
  title: "roast-chicken 16160-768x591"
audio: null
selfAssessment:
  quizzes:
    - question: "`window.toolManager.registerTool()` で `naturalLanguageProperties` を省略してツールを登録した場合の挙動として正しいものはどれですか？"
      answers:
        - text: "ブラウザ内蔵エージェントへ公開され、引数の説明文は関数名から自動生成される"
          correct: false
          explanation: "`naturalLanguageProperties` を省略したツールはブラウザ内蔵エージェントには公開されません。説明文やスキーマの自動生成も行われません。"
        - text: "ブラウザ内蔵エージェントには公開されず、構造化クローン可能な値をやり取りできる Web-to-Web ツールとして登録される"
          correct: true
          explanation: "`naturalLanguageProperties` を省略すると AI 向けではなく Web-to-Web ツールとして登録され、入力は構造化クローン可能な `object`、出力は `Date` や `Map`・`Blob` などの任意の値を型を保ったままやり取りできます。"
        - text: "`description` と `outputSchema` が欠けているため、`TypeError` で登録が拒否される"
          correct: false
          explanation: "`description`・`inputSchema`・`outputSchema` が必須になるのは `naturalLanguageProperties` を指定した場合のみです。`naturalLanguageProperties` 自体を省略すれば Web-to-Web ツールとして登録できます。"
        - text: "登録自体は成功するが、`ToolSource` 経由では参照できず同一ページ内の `execute()` からのみ呼び出せる"
          correct: false
          explanation: "Web-to-Web ツールは同一オリジンのページや `exposedToOrigins` で許可したオリジンから `ToolSource` を通じて発見・実行できます。"
published: true
---
[WebMCP](https://webmachinelearning.github.io/webmcp/) は、Web アプリケーションの機能を構造化されたツールとして公開し、AI エージェントや他のページから直接呼び出せるようにする JavaScript API です。WebMCP の基本的な仕組みや導入事例については、これまでの記事（[Web アプリケーションをツール化する WebMCP](https://azukiazusa.dev/blog/webmcp-for-web-applications)、[ChatGPT デスクトップの Codex から WebMCP 対応 TODO アプリを操作する](https://azukiazusa.dev/blog/chatgpt-desktop-codex-webmcp-todo-app)）で紹介してきました。

初期提案の `navigator.modelContext` から Chrome の Origin Trial で採用された `document.modelContext` へと変遷してきた WebMCP ですが、2026 年 12 月に仕様が大きく改定されました。ツールを登録する API は `window.toolManager`（`ToolManager`）へ移行し、従来の `ModelContext` が担っていた登録・発見・実行の責務が 3 つのインターフェースに分離されています。

この記事では、`document.modelContext` から `window.toolManager` へ何が変わったのか、なぜこの形に再設計されたのかを紹介します。

:::warning
WebMCP は W3C Web Machine Learning Community Group で策定中の実験的な提案仕様であり、API の形は今後も変更される可能性があります。この記事の内容は 2026 年 12 月末時点の最新ドラフト仕様に基づいており、現行の Chrome 149 / Edge 150 の Origin Trial 実装（`document.modelContext`）ではそのまま動作しません。また、`window.toolManager`・`ToolSource`・`Tool`・`ToolExecutionError` はいずれも Secure Context（HTTPS または `localhost`）でのみ利用できます。
:::

## document.modelContext から 3 つのインターフェースへ

これまでの `document.modelContext` は、1 つのオブジェクトにツールの登録（`registerTool()`）、一覧取得（`getTools()`）、実行（`executeTool()`）、各種イベント（`toolchange`・`toolactivated`・`toolcancel`）をすべて載せる構成でした。

2026 年 12 月の一連の仕様変更（[PR #416](https://github.com/webmachinelearning/webmcp/pull/416)・[PR #420](https://github.com/webmachinelearning/webmcp/pull/420)・[PR #435](https://github.com/webmachinelearning/webmcp/pull/435)）により、`ModelContext` インターフェースは廃止され、役割ごとに次の 3 つのインターフェースへ分離されました。

- `window.toolManager`: 現在のドキュメントにツールを登録する `registerTool()` と、非同期の初期化完了をブラウザ内蔵エージェントへ伝える `waitForToolsUntil()` を提供する
- `ToolSource`: 対象の `WindowProxy`（`iframe.contentWindow` や `window.parent` など）が公開しているツール一覧を `.tools` で取得し、増減を `change` イベントで監視する
- `Tool`: 発見した 1 件のツール登録に 1 対 1 で紐づくハンドルであり、`tool.execute()` でツールを実行する

開発者にとっては、ツールを提供する側と利用する側のコードが明確に分かれるうえ、AI エージェント向けの説明文を持たない通常の関数も親ページや iframe 間で安全に呼び出せるようになるのが大きな利点です。

html> webmcp-tool-manager-architecture

ツールを提供するページは `window.toolManager.registerTool()` で関数とメタデータを登録します。親ページや iframe、ページ内エージェントなどの呼び出し側は `ToolSource` を通じて公開中のツール一覧と変更通知を受け取り、取得した `Tool` ハンドルの `execute()` を呼ぶことで、提供側の `execute()` コールバックを実行して結果またはエラーを受け取ります。一方、ブラウザ内蔵エージェントはページ上で JavaScript を実行せず、ブラウザ内部の仕組みを通じて `naturalLanguageProperties` を持つツールを取得・実行します。

### 従来の書き方からの主な差分

まず従来の `document.modelContext.registerTool()` で TODO 追加ツールを登録していたコードを確認します。

```js
const controller = new AbortController();

await document.modelContext.registerTool(
  {
    name: "add-todo",
    title: "TODO を追加",
    description: "新しい TODO 項目をリストの末尾に追加します。",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "追加する TODO のタイトル" },
      },
      required: ["title"],
    },
    annotations: { readOnlyHint: false },
    execute: async ({ title }) => addTodo(title),
  },
  { signal: controller.signal },
);
```

新しい `window.toolManager.registerTool()` では次のように書き換えます。

```js {3, 5, 15, 23, 26}
const controller = new AbortController();

await window.toolManager.registerTool({
  name: "add-todo",
  naturalLanguageProperties: {
    title: "TODO を追加",
    description: "新しい TODO 項目をリストの末尾に追加します。",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "追加する TODO のタイトル" },
      },
      required: ["title"],
    },
    outputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
      },
      required: ["id", "title"],
    },
    annotations: { effectHint: "modifies" },
  },
  execute: async ({ title }) => addTodo(title),
  signal: controller.signal,
});
```

この書き換えには、メソッド名の変更に加えて次の仕様変更が含まれています。

- 登録用 API の変更と引数の統合: `document.modelContext.registerTool(tool, options)` が `window.toolManager.registerTool(tool)` になり、第 2 引数だった `signal` やオリジン制御のオプションが `ToolManagerTool` オブジェクトへ統合された
- `naturalLanguageProperties` の導入と `outputSchema` の必須化: `title`・`description`・`inputSchema`・`outputSchema`・`annotations` が `naturalLanguageProperties` にまとめられ、`outputSchema` も必須になった
- `annotations` の刷新: 真偽値の `readOnlyHint` ではなく、`effectHint`（`"none"` / `"modifies"` / `"consequential"` / `"unknown"`）、`outputTrustHint`（`"trusted"` / `"untrusted"` / `"unknown"`）、`audienceHint`（`"user"` / `"developer"` / `"unknown"`）の 3 つのプロパティになり、それぞれ列挙値を取る
- `toolactivated` / `toolcancel` イベントの削除: `toolactivated` と `toolcancel` が仕様から削除され、`ToolManager` は `EventTarget` を継承しなくなった

## なぜ ToolManager に変わったのか

`document.modelContext` から `window.toolManager` への変更は、単なるプロパティ名の見直しではありません。きっかけは、Mozilla の Jake Archibald 氏が 2026 年 8 月に提出した [Issue #236](https://github.com/webmachinelearning/webmcp/issues/236) でした。

この Issue では、「WebMCP を LLM 専用の仕組みとして切り出すのではなく、ウィンドウや iframe、Worker 間で関数を呼び出す汎用的な通信の仕組みとして位置付け直したほうが自然ではないか」と提案されました。現在、別ウィンドウや iframe 間で型付きの関数を呼び出すには `postMessage()` 上に自前でリクエスト ID やエラー返却、キャンセル処理を組み込むか、それらを隠蔽する [Comlink](https://github.com/googlechromelabs/comlink) のような外部ライブラリを使う必要があります。WebMCP の土台となる関数呼び出し基盤を先に汎用化し、その上に AI エージェント向けの自然言語メタデータ（説明文や JSON Schema）を載せる二層構造にすれば、AI を使わない Web アプリでも恩恵を受けられるという考え方です。

このフィードバックを受けて [PR #375](https://github.com/webmachinelearning/webmcp/pull/375) で汎用ツール呼び出しの設計が詰められ、WebMCP は次の 2 種類のツールを同じ基盤で扱う形へと再設計されました。

| 観点 | Web-to-Web ツール | AI 向けツール（Web-to-Model） |
| --- | --- | --- |
| 登録時の指定 | `naturalLanguageProperties` を省略する | `naturalLanguageProperties` を指定する |
| 入出力の型 | 入力は[構造化クローン（Structured Clone）](https://html.spec.whatwg.org/C#serializable-objects)可能な `object`（省略時 `{}`）、出力は構造化クローン可能な任意の値（`Blob`・`Map`・`Date` など） | 入力は JSON 化可能な `object`（省略時 `{}`）、出力は任意の JSON 値 |
| `undefined` 返却時 | `undefined` のまま返る | `null` に変換される |
| ブラウザ内蔵エージェントへの公開 | 公開されない | 公開される |
| `ToolSource` 経由の参照 | 同一オリジンと `exposedToOrigins` の許可先 | 同一オリジンと `exposedToOrigins` の許可先 |

この再設計はインターフェースの分割にも直結しています。

- `Document` ではなく `Window` に配置した理由: クロスオリジンのページからは相手の `document` にアクセスできないため、`document.modelContext` にツール発見の API を置く構造では別ウィンドウ間の通信に無理が生じる（[Issue #237](https://github.com/webmachinelearning/webmcp/issues/237)）。そこで、登録側を `window.toolManager` に移し、発見側を任意の `WindowProxy` を受け取る `new ToolSource(windowProxy)` に切り離した
- `ToolSource` を `EventTarget` にした理由: [WebMCP Explainer](https://github.com/webmachinelearning/webmcp/blob/main/README.md#4-other-tool-discovery-shapes) によると、`Window#getTools()` を直接追加する案では同一オリジン呼び出し時に戻り値が呼び出し先の Realm（window ごとの JavaScript 実行環境）に属してしまう問題があった。また `ToolObserver` コールバック案は単一の対象を監視する一般的なユースケースで W3C TAG の方針とずれるため、呼び出し側の Realm に `.tools` と `change` イベントを持つ `ToolSource` に落ち着いた
- `toolactivated` / `toolcancel` を削った理由: [Issue #126](https://github.com/webmachinelearning/webmcp/issues/126) の議論で、最初のバージョンにおける明確なユースケースが固まっておらず、別の提案とも重なるため一度仕様から外す判断になった

この二層構造への転換は他ブラウザベンダーの評価にも影響しました。Mozilla の [Standards Position #1412](https://github.com/mozilla/standards-positions/issues/1412) では、AI エージェント向けの自然言語メタデータにはプロンプトインジェクションの懸念を残しつつも、汎用的なツール呼び出し基盤としての有用性を評価し、2026 年 12 月 16 日に `position: positive` へ変更されています。一方、WebKit の [Standards Position #670](https://github.com/WebKit/standards-positions/issues/670) は 2026 年 6 月時点の `position: oppose` のまま更新されていません。

## 新しい API の使い方

ここからは、新しい仕様の中心となる 5 つの要素を、最小のコード例で確認します。

- `window.toolManager.registerTool()` と `waitForToolsUntil()`
- `naturalLanguageProperties` を省いた Web-to-Web ツール
- `ToolSource` と `Tool#execute()`
- `ToolExecutionError` によるエラーの区別
- クロスオリジン公開と `tool-composition`

### window.toolManager.registerTool() でツールを登録する

まずは解除用の `AbortController` を渡して AI エージェント向けのツールを登録する例です。`todos` 配列を更新して DOM に反映する `addTodo` 関数をツールとして公開します。

```js
const todos = [];
const listEl = document.querySelector("#todo-list");

function addTodo(title) {
  // 現仕様では inputSchema の自動検証は行われないため、型も含めて検証する
  if (typeof title !== "string" || !title.trim()) {
    throw new RangeError("title must be a non-empty string");
  }
  const trimmed = title.trim();
  const todo = { id: crypto.randomUUID(), title: trimmed, createdAt: new Date() };
  todos.push(todo);
  const li = document.createElement("li");
  li.textContent = todo.title;
  listEl.append(li);
  return todo;
}

const addTodoController = new AbortController();

async function registerInitialTools() {
  await window.toolManager.registerTool({
    name: "add-todo",
    naturalLanguageProperties: {
      title: "TODO を追加",
      description: "新しい TODO 項目をリストの末尾に追加します。",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string", description: "追加する TODO のタイトル" },
        },
        required: ["title"],
      },
      outputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
        },
        required: ["id", "title"],
      },
      annotations: { effectHint: "modifies" },
    },
    execute({ title }) {
      const todo = addTodo(title);
      return { id: todo.id, title: todo.title };
    },
    signal: addTodoController.signal,
  });
}

window.toolManager.waitForToolsUntil(registerInitialTools());

// 不要になったタイミングで登録を解除する
// addTodoController.abort();
```

`window.toolManager.registerTool()` は `ToolManagerTool` オブジェクトを 1 つ受け取り、登録が完了すると解決する `Promise<undefined>` を返します。押さえておきたい仕様上の挙動は次のとおりです。

- `naturalLanguageProperties` を指定するときは、`description`・`inputSchema`・`outputSchema` の 3 つがいずれも必須であり、いずれかを欠くと `TypeError` で Promise が reject される。また `description` が空文字のときは `InvalidStateError`、スキーマが JSON オブジェクトとしてシリアライズできないときは `TypeError` になる
- `annotations` を指定した場合、省略した項目は `"unknown"` になる（エージェントが「未指定」と「明示的に副作用なし」を区別できるようにするため）。なお `annotations` プロパティ自体を省略すると、参照時の `Tool#annotations` は `null` になる
- 登録解除は `unregisterTool()` のようなメソッドではなく、登録時に `signal` を渡した `AbortController` の `abort()` で行う。既に実行中の呼び出しは中断されない（実行中の処理自体を中断したい場合は、後述の `tool.execute()` 側の `signal` を使う）
- 起動時に権限取得などの非同期処理を経てツールを登録する場合は、`window.toolManager.waitForToolsUntil(promise)` に初期化の Promise を渡す。ブラウザ内蔵エージェントは（ブラウザが定めたタイムアウト時間まで）その完了を待ってから初期ツール一覧を取得する

### naturalLanguageProperties を省いた Web-to-Web ツール

iframe や親ウィンドウなど他のページからだけ呼び出したい関数は、`naturalLanguageProperties` を省略して登録します。

```js
await window.toolManager.registerTool({
  name: "export-todos",
  execute({ since }) {
    const matched = todos.filter((todo) => todo.createdAt >= since);
    return {
      exportedAt: new Date(),
      byId: new Map(matched.map((todo) => [todo.id, todo.title])),
    };
  },
});
```

`naturalLanguageProperties` がないツールはブラウザ内蔵エージェントには一切公開されません。一方で、呼び出し時の引数オブジェクトと戻り値は JSON シリアライズではなく構造化クローンで受け渡されるため、上記の `Date` や `Map`、`Blob`、`ArrayBuffer` などの値を型を保ったままやり取りできます。また、`execute` が `undefined` を返したとき、AI 向けツールでは JSON 変換に合わせて `null` になりますが、Web-to-Web ツールでは `undefined` のまま返ります。

### ToolSource と Tool#execute() による発見と実行

登録されたツールを同一タブ内の iframe や親ページ、同一ページ内から発見して実行するには、`new ToolSource(windowProxy, options)` を使います。なお、現時点の仕様では `Tool#execute()` の実行対象は同一タブ内のフレームツリー（同じ traversable navigable）に限定されており、別タブやポップアップ間の実行は `InvalidStateError` になります（対応は [Issue #227](https://github.com/webmachinelearning/webmcp/issues/227) で検討中）。

```js
const stopTracking = new AbortController();
const source = new ToolSource(window, { signal: stopTracking.signal });

source.addEventListener("change", async () => {
  const addTodoTool = source.tools.find((tool) => tool.name === "add-todo");
  if (!addTodoTool) return;

  const callController = new AbortController();
  const added = await addTodoTool.execute(
    { title: "牛乳を買う" },
    { signal: callController.signal },
  );
  console.log("追加結果:", added);
});
```

`change` イベントはツール一覧が更新されるたびに発火するため、上の例のように副作用のあるツールを 1 回だけ実行する用途では `{ once: true }` や実行済みフラグを組み合わせるか、ボタン操作などのイベントハンドラから最新の `source.tools` を参照して実行します。

`ToolSource` は対象の `WindowProxy` が持つブラウジングコンテキストに紐づき、次の挙動をします。

- 生成直後の `source.tools` は空配列であり、非同期のタスクで初期スナップショットが反映される。公開中のツールが 1 件以上あれば `change` イベントが発火する（0 件のときは発火しない）。配列は `name` の昇順に並んだ `FrozenArray<Tool>`
- 特定の `Document` ではなくブラウジングコンテキストを監視するため、画面遷移や BFCache からの復元を跨いでも監視が続く
- `options.signal` に対応する `AbortController` で `abort()` を呼ぶと監視を終了し、`source.tools` が空になる
- Web-to-Web ツールを `Tool` オブジェクトから参照すると、`title` と `description` は `""`、`inputSchema`・`outputSchema`・`annotations` は `null` になる
- 呼び出し側が `tool.execute(inputObject, { signal })` の `signal` を中断すると、`execute()` は `signal.reason`（無引数の `abort()` では `AbortError`）で reject され、提供側の `execute(inputObject, { signal })` コールバックへ常に渡される中断通知用の `AbortSignal` も中断状態になる

また、各 `Tool` オブジェクトは「ツール名」ではなく「特定の 1 回の登録インスタンス」に紐づいています。あるツールを `abort()` で登録解除したあとに同じ名前で再登録しても、古い `Tool` ハンドルの `execute()` を呼ぶと新しいツールを誤って実行せず、`NotFoundError` で失敗します。

### ToolExecutionError によるエラーの区別

`tool.execute()` が失敗したとき、呼び出し側では「ツールの実装側がアプリケーション側のエラーを投げたのか」「ツールが未登録・キャンセルされたといったブラウザ側のエラーなのか」を区別する必要があります。新仕様では [`ToolExecutionError`](https://webmachinelearning.github.io/webmcp/#tool-execution-error-interface) が導入されました。

```js
try {
  await addTodoTool.execute({ title: "   " });
} catch (err) {
  if (err instanceof ToolExecutionError) {
    // ツール側の execute() が投げた例外。cause に元のエラーが入る
    console.log("ツール起因エラー:", err.message, err.cause);
  } else {
    // NotFoundError や AbortError などブラウザ側のエラー
    console.error("プラットフォームエラー:", err.name, err.message);
  }
}
```

`ToolExecutionError` は `DOMException` のサブクラスですが、スクリプトから `new ToolExecutionError()` のように生成できません。ツールの `execute()` コールバックが投げた例外だけがブラウザによって `ToolExecutionError` にラップされ、元の例外が構造化クローンされて `err.cause` に格納されます。クロスオリジンの呼び出し元へスクリプトの URL 構造が漏れるのを防ぐため、`err.cause` が `Error` インスタンスであっても `stack` プロパティは取り除かれます。また、関数など構造化クローンできない値で reject された場合、`err.cause` は `undefined` になります。

### クロスオリジン公開と tool-composition

異なるオリジン間でツールをやり取りする場合、提供側と呼び出し側の双方によるオプトインが必要です。

- Web-to-Web の公開制御: 提供側が `registerTool()` の `exposedToOrigins` に許可オリジンを指定し、呼び出し側が `new ToolSource(windowProxy, { fromOrigins: [...] })` に信頼するオリジンを指定する。どちらもデフォルト値は空配列（同一オリジンのみ許可）
- クロスオリジン iframe のツールをブラウザ内蔵エージェントへ見せる制御: 全 WebMCP API を制限していた従来の `tools` Permissions Policy は廃止され（API 自体の利用は Secure Context であればクロスオリジン iframe でも可能）、埋め込み側が `<iframe allow="tool-composition">` を指定し、埋め込まれる側が `registerTool()` の `composedUnderAncestorOrigins` にクロスオリジンの祖先オリジンをすべて（または任意の祖先を許可する `["*"]` のみを）指定する方式に変わった

## まとめ

- 2026 年 12 月の仕様改定で `document.modelContext` が廃止され、登録の `window.toolManager`、発見・監視の `ToolSource`、実行の `Tool` の 3 つのインターフェースへ分離された。あわせて `toolactivated` / `toolcancel` イベントも仕様から削除された
- 変更の背景には、Mozilla からのフィードバックを契機に、AI エージェント専用 API からウィンドウ・iframe 間の汎用的なツール呼び出し基盤（Web-to-Web）を土台とする二層構造へ再設計した経緯がある
- `registerTool()` は `ToolManagerTool` オブジェクト 1 つだけを引数に取る形になり、`naturalLanguageProperties` を指定する AI 向けツールでは `description`・`inputSchema`・`outputSchema` の指定が必須、`naturalLanguageProperties` を省略した場合は構造化クローン対応の Web-to-Web ツールとして登録される
- `ToolExecutionError` の導入により、ツール自身が投げた例外とブラウザ側のプラットフォームエラーを型で区別できるようになった

## 参考

- [WebMCP Draft Community Group Report](https://webmachinelearning.github.io/webmcp/)
- [webmachinelearning/webmcp — README（Explainer）](https://github.com/webmachinelearning/webmcp/blob/main/README.md)
- [webmachinelearning/webmcp — Browser and Agent Implementation Status](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md)
- [Issue #236: Reposition feature as a generic communication tool?](https://github.com/webmachinelearning/webmcp/issues/236)
- [PR #416: Introduce `ToolManager`, and move tool registration to it](https://github.com/webmachinelearning/webmcp/pull/416)
- [PR #420: Move `ModelContext#executeTool()` to `Tool.execute()`](https://github.com/webmachinelearning/webmcp/pull/420)
- [PR #423: Introduce `ToolExecutionError` non-constructible interface for userland errors](https://github.com/webmachinelearning/webmcp/pull/423)
- [PR #424: Make non-nLP tools support serializable/transport inputs and outputs](https://github.com/webmachinelearning/webmcp/pull/424)
- [PR #433: Replace the `tools` permissions policy with `tool-composition`](https://github.com/webmachinelearning/webmcp/pull/433)
- [PR #435: Replace `ModelContext#getTools()` with `ToolSource`](https://github.com/webmachinelearning/webmcp/pull/435)
- [PR #438: Remove `toolactivated` and `toolcancel` events](https://github.com/webmachinelearning/webmcp/pull/438)
- [PR #439: Rename: settle on `exposedToOrigins` and `composedUnderAncestorOrigins`](https://github.com/webmachinelearning/webmcp/pull/439)
- [PR #445: Merge `ToolManagerRegisterToolOptions` into `ToolManagerTool`](https://github.com/webmachinelearning/webmcp/pull/445)
- [Issue #430: Implementation experience: what 303 live sites register](https://github.com/webmachinelearning/webmcp/issues/430)
- [Mozilla Standards Positions #1412: WebMCP](https://github.com/mozilla/standards-positions/issues/1412)
- [WebKit Standards Positions #670: WebMCP](https://github.com/WebKit/standards-positions/issues/670)
