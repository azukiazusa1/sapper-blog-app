---
id: E4XbRARmDDoaBw4NrDWLL
title: "SolidJS 2.0 の Async Solid を理解する"
slug: "solidjs-2-async-solid"
about: "フロントエンドでデータ取得や更新を非同期にすると、ローディングフラグや競合対策がコンポーネント中に散らばりやすくなります。SolidJS 2.0 の Async Solid は非同期処理をリアクティブグラフの内部に取り込み、更新中は前の画面を保持する Hold モデルを採用しました。この記事では Async Solid の仕組みと主要 API の挙動をデモを交えて解説します。"
createdAt: "2026-12-10T20:16+09:00"
updatedAt: "2026-12-10T20:16+09:00"
tags: ["SolidJS"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/6JDxbdL5RIb2BQzUapa3DM/be78b85d2cec1200e85fbfc380d29aef/oroshi-soba_24164-768x630.png"
  title: "おろしそばのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "Solid 2.0 で一度データが表示された後に入力シグナルを変更した場合のデフォルトの動作と、操作したタブだけ即座に選択状態を移すための組み合わせとして正しいものはどれですか？"
      answers:
        - text: "`<Loading>` のフォールバックへ自動的に戻り、`isPending` でタブの選択状態を先読みする"
          correct: false
          explanation: "`<Loading>` は初回読み込み専用であり、2 回目以降の更新ではデフォルトでフォールバックへ戻りません。また更新先の値を先読みするのは `isPending` ではなく `latest` です。"
        - text: "前の画面を保持（Hold）したまま裏で取得を進め、タブの選択状態は `latest` で最新値を読み取る"
          correct: true
          explanation: "記事で解説しているとおり、更新時はデフォルトで前の画面を保持し、操作した UI コントロールだけ更新先の値を反映したい場合に `latest` を使用します。"
        - text: "`startTransition` で更新を囲むことで前の画面を保持し、`createResource` の状態フラグで更新中を判定する"
          correct: false
          explanation: "Solid 2.0 では `startTransition` と `createResource` が廃止されており、Hold は通常のシグナル更新でデフォルト有効になります。"
        - text: "`createDeferred` をタブのボタンに適用して選択状態を先行させ、コンテンツ領域は `<Errored>` 境界で待機する"
          correct: false
          explanation: "`createDeferred` は遅いデータソースを Hold から外すためのものであり、`<Errored>` はローディングではなくエラー捕捉を担当します。"
    - question: "`createOptimisticStore` と `action` を使った楽観的更新で、サーバーへの保存リクエストが失敗したときに起きる挙動として正しいものはどれですか？"
      answers:
        - text: "保存前のスナップショットを手動で戻さない限り、仮表示された項目が画面に残り続ける"
          correct: false
          explanation: "Solid 2.0 の楽観的書き込みは確定データ本体を書き換えない一時的な仮の変更であり、アクション完了時に自動破棄されるため手動のロールバック処理は不要です。"
        - text: "直近の `<Errored>` 境界が自動的にエラーフォールバックへ切り替わり、一覧全体が置き換わる"
          correct: false
          explanation: "`action` の失敗は返り値の Promise が reject されるだけで `<Errored>` には届きません。エラー表示には `.catch()` や `try / catch` を使います。"
        - text: "`refresh` を呼び出すまで仮の変更は破棄されず、仮表示が維持される"
          correct: false
          explanation: "仮の変更の破棄は `action` の完了時（成功・失敗を問わず）に自動で行われ、`refresh` は成功後に確定データと整合を取るために呼び出します。"
        - text: "アクションの完了時に一時的な仮の変更が自動的に破棄され、画面は確定データの状態へ戻る"
          correct: true
          explanation: "記事の実機検証でも確認したとおり、失敗すると仮の変更が自動で取り除かれて追加行が消え、ロールバック用のコードを書かずに元の状態へ戻ります。"

published: true
---

フロントエンドで API からデータを取得・更新するコードは、思った以上に複雑になりがちです。ローディング中を表すフラグ、未取得時の `undefined` チェック、競合状態（race condition）の対策、楽観的更新が失敗したときの巻き戻しなど、非同期処理を扱うコードはコンポーネント中に散らばりやすく、UI の状態遷移が複雑になりがちなためです。

2026 年 11 月 16 日に安定版が公開された [Solid 2.0](https://www.solidjs.com/blog/solid-2-0-the-long-hold) では、非同期処理をリアクティブグラフへ組み込む「Async Solid」が導入されました。Promise を返す処理を通常のリアクティブな値と同じように扱い、ローディング表示・更新中の画面保持・楽観的更新をフレームワーク側で一貫して制御する仕組みです。

同じ課題に対して React チームも、[Async React](https://github.com/reactwg/async-react) という設計指針のもとで `Suspense` や `useTransition` などを組み合わせ、ローディング表示や競合状態の制御をフレームワーク側へ任せる仕組みを進めています。両者は開発者が手書きする非同期の制御コードを減らすという目標を共有しながら、フレームワークの土台の違いから異なる設計を選んでいます。

この記事では、Solid 2.0 のクライアント側における非同期リアクティビティの仕組みを紹介します。

## リアクティブグラフに組み込まれた非同期と Hold

SolidJS の作者 Ryan Carniato 氏は、[Solid 2.0 RC の発表](https://github.com/solidjs/solid/discussions/2995)で「これまでのフレームワークは、非同期を同期コアの外側から降りかかる出来事として扱ってきた」と振り返っています。非同期を外部イベントとして扱うと、コンポーネント内で待機したときに子コンポーネントの取得まで連鎖的に遅れるウォーターフォールが起きたり、データ取得の位置とローディング表示の範囲を切り離しにくくなったりします。

Signal ベースのフレームワークはもともと、どの状態が変わったらどの派生計算や DOM を更新するかという依存ネットワーク（リアクティブグラフ）を内部に持っています。Solid 1.x まではこのグラフが同期的な計算専用だったため、API 通信のたびにグラフの外側で `loading` フラグや `error` 状態、`undefined` チェックを管理する必要がありました。

html> solid-2-reactive-graph-before

Solid 2.0 はこの構造を変え、リアクティブグラフそのものを非同期に対応させました。例えば他の状態から派生値を計算する `createMemo` に渡す関数が `Promise` を返せるようになり、値を参照すると解決済みの値が返ります。

```tsx
function UserProfile(props: { id: string }) {
  // fetchUser は Promise<User> を返すが、user() は User 型として参照できる
  const user = createMemo(() => fetchUser(props.id));

  return <p>{user().name}</p>;
}
```

html> solid-2-reactive-graph

これには次のような利点があります。

- 値を参照するときに `await` や `undefined` チェックが不要になり、解決済みの値 `T` としてそのまま扱える
- 依存する値の変化に伴う再取得と競合対策をリアクティブグラフに任せられる

この挙動はまだ解決していない値を下流が読んだときに内部で `NotReadyError` を投げ、リアクティブグラフがそれを捕捉して解決後に再評価するという仕組みで実現されています。

この仕組みを支えているのが、SolidJS のコンポーネント関数は初回しか実行されないという実行モデルです。JSX の props は値が使われる場所で評価される遅延 getter にコンパイルされるため、親で `createMemo` を作成して子へ `product={product()}` のように渡しても、実際に `props.product.name` を読む末端の式に到達するまで待機は起きません。そのためデータ取得をツリーの上位へ置いて早く通信を始め、ローディング境界を最小範囲の下位へ置く構成を無理なく作れます。

さらに、子コンポーネントが親の非同期値に依存しない限り、親子でネストしていても並列に通信を開始できます。

```tsx
function ProductDetail(props: { id: string }) {
  const product = createMemo(() => fetchProduct(props.id));

  return (
    <article>
      <h1>{product().name}</h1>
      <Reviews productId={props.id} />
    </article>
  );
}

function Reviews(props: { productId: string }) {
  const reviews = createMemo(() => fetchReviews(props.productId));
  return <For each={reviews()}>{(r) => <li>{r.text}</li>}</For>;
}
```

上の例では `fetchProduct` の完了を待機するのは `product().name` を参照する `<h1>` の式だけです。子の `Reviews` は `fetchProduct` の完了を待たずに `fetchReviews` を並列に開始できます。直列の通信になるのは、子が `product().brandId` のように親のレスポンス自体に依存する場合だけです。

### 更新時に前の画面を保つ Hold モデル

Solid 2.0 が非同期データを扱ううえで中心となるのが Hold（保持）という考え方です。Hold とは、非同期処理が完了するまで状態の更新を保留し、現在の画面をそのまま維持する仕組みのことです。[公式ドキュメントの Async reactivity](https://docs.solidjs.com/concepts/async-reactivity) にあるとおり、初回読み込みと 2 回目以降の更新は明確に区別されます。

1. 初回読み込み: まだ表示できる確定値がないため、最も近い `<Loading>` 境界が `fallback` を表示する
2. 表示確定: `Promise` が解決するとコンテンツが表示される
3. Hold 更新中: 一度確定した後に依存するシグナルを更新すると、`<Loading>` のフォールバックへは戻らず、古い画面を表示したまま裏で新しい値を取得する
4. 一括反映: その変更に依存する非同期計算がすべて解決した時点で、古い値から新しい値へ画面全体が一度に切り替わる

html> solid-2-async-hold

:::info
React の [`useTransition`](https://react.dev/reference/react/useTransition) でも前の画面を保ったまま裏で更新を進められますが、保持したい更新だけを `startTransition`（や Async React の `action` prop）で明示的に囲むオプトイン方式です。一方の Solid 2.0 は逆のデフォルトを選び、すべてのシグナル更新を自動で Hold することで `startTransition` 自体を不要にしています。
:::

更新中に古い画面を保持することで、ページの一部だけ新しいデータに切り替わり他が古いまま残る「画面の不整合（tearing）」や、タブ切替のたびにスピナーがちらつく現象を防げます。一方で、自動で保持されるため「クリックしたのに画面がまったく反応しない」状態を作りやすいというトレードオフも生まれます。

:::info
Solid 2.0 の開発ビルドで attribution（原因追跡）を有効にすると、保持された更新に画面上のフィードバックが一切ない状態を `[SILENT_HOLD]`（デフォルトで 100ms で info、200ms で警告）、更新中の表示を出していても最後の入力から反映までが長引いた状態を `[LONG_HOLD]`（デフォルトで 500ms で info、1000ms で警告）として検出できます。attribution は `solid-js/attribution` から読み込んだ `attribution.enable()` を呼び出すと有効になります。
:::

## 読み取りの非同期

ここからは Async Solid の主要 API がどう動くかを実際に確認してみましょう。

### `createMemo` で非同期値を同期的な値として扱う

次のコードは、`props.id` が変わるたびに商品情報を取得し、初回読み込み中だけ `<Loading>` のフォールバックを表示する例です。

```tsx {12}
import { Loading, createMemo } from "solid-js";

type Product = { name: string; description: string; price: number };

async function fetchProduct(id: string): Promise<Product> {
  const res = await fetch(`/api/products/${id}`);
  return res.json();
}

function ProductDetail(props: { id: string }) {
  // Promise<Product> を返すが、product() の型は Product になる
  const product = createMemo(() => fetchProduct(props.id));

  return (
    <Loading fallback={<p>商品を読み込み中...</p>}>
      <article>
        <h1>{product().name}</h1>
        <p>{product().description}</p>
      </article>
    </Loading>
  );
}
```

`createMemo` の内部の `fetchProduct(props.id)` は `Promise<Product>` を返しますが、`product()` の返り値は解決後の `Product` として扱えます。そのため jsx 内では `await` や `undefined` チェックをせずに、同期的な値のように `product().name` のように参照できているのです。

SolidJS の依存追跡は同期的に実行されているあいだだけ行われる点に注意してください。最初の `await` に到達した時点で同期実行が終わるため、`await` より後に読んだシグナルは追跡対象になりません。

```ts
const [id, setId] = createSignal("1");
const [permissions, setPermissions] = createSignal<string[]>(["read"]);

// NG: permissions() が await の後にあるため、permissions が変わっても再計算されない
const profile = createMemo(async () => {
  const user = await fetchUser(id());
  return { user, canEdit: permissions().includes("edit") };
});

// OK: 最初の await より前にリアクティブな値をすべて読み出しておく
const profile = createMemo(async () => {
  const userId = id();
  const canEdit = permissions().includes("edit");
  const user = await fetchUser(userId);
  return { user, canEdit };
});
```

同様に、新しい実行で古いリクエストが不要になったときに通信自体を止めたい場合も、最初の `await` の前に `onCleanup` で `AbortController` を登録しておく必要があります。

```ts
const results = createMemo(async () => {
  const q = query(); // 最初の await より前にリアクティブな入力を読む
  const controller = new AbortController();
  onCleanup(() => controller.abort());

  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
    signal: controller.signal,
  });
  return res.json();
});
```

### `<Loading>` で初回読み込みのフォールバックを区切る

`<Loading>` は、Solid 1.x の `<Suspense>` に代わるコンポーネントです。内側で未解決の非同期値が参照されたとき（内部で `NotReadyError` が投げられたとき）に、最も近い `<Loading>` がそれをキャッチし、初回の値が揃うまで `fallback` を表示します。

以下のようにスケルトンに置き換えたい領域だけを個別に `<Loading>` で囲みます。

```tsx
<>
  <ProductPicker value={productId()} onSelect={setProductId} />
  <Loading fallback={<DetailSkeleton />}>
    <ProductDetail id={productId()} />
  </Loading>
  <Loading fallback={<CardSkeleton />}>
    <Recommendations id={productId()} />
  </Loading>
</>
```

### 更新中の見せ方を制御する 4 つの API

一度データが表示された後に入力シグナルを変更すると、デフォルトでは Hold モデルにより前の画面がそのまま残ります。更新中にユーザーへ何を見せるかは、画面の設計に応じて次の 4 つの API で制御します。

- `isPending`
- `latest`
- `<Loading on={...}>`
- `createDeferred`

#### `isPending`: 更新中かどうかを問い合わせる

`isPending(fn)` は、引数に渡した式やシグナルが新しい非同期結果の到着を待っているあいだ `true` を返す関数です。例えば画面全体をローディングに切り替えず、更新中の領域だけスタイルを変えたいときに使います。

```tsx
const [query, setQuery] = createSignal("");
const results = createMemo(() => searchProducts(query()));

<ul class={{ stale: isPending(results) }}>
  <For each={results()}>{(product) => <li>{product.name}</li>}</For>
</ul>;
```

`isPending` は非同期メモ自身だけでなく、更新の起点になった入力シグナル（`isPending(query)`）にも使えます。これにより子の内部で `fetch` していても、上流のシグナルへの書き込み自体が解決まで保持されるため、親から保留状態を検知できます。

#### `latest`: 保持中の新しい入力値を先取りする

Hold のあいだは入力シグナルも古い値を保ち続けるため、たとえばタブをクリックしても通信完了までタブの選択状態が切り替わりません。このように操作した UI だけは通信完了を待たずに反映したい場面で使うのが `latest(fn)` です。Hold 中でも更新先の最新値を先取りして返すため、タブの選択表示だけを即座に新しい項目へ移せます。

操作対象の UI コントロールには `latest` を使い、コンテンツ領域には通常の参照と `isPending` を組み合わせるのが定番のパターンです。

```tsx
function App() {
  const [selectedId, setSelectedId] = createSignal("frontend");

  return (
    <>
      <TabList selectedId={latest(selectedId)} onSelect={setSelectedId} />
      <main class={{ stale: isPending(selectedId) }}>
        <ProjectPane id={selectedId()} />
      </main>
    </>
  );
}
```

これによりクリック直後にタブの選択表示だけが新しい項目へ移り、コンテンツ領域は前の内容を保ったままデータ到着後に切り替わるという挙動を実現できます。

次のデモは `latest` と `isPending` を組み合わせてタブを切り替えた様子です。タブをクリックした瞬間に選択状態だけが先に移り、下のコンテンツ領域は `<Loading>` に戻らず前回の状態が保持されている点に注目してください。

!v(https://videos.ctfassets.net/in6v9lxmm5c8/6CBmN1zcNywJA9FKf9xkjr/fe0f71b3388cf84c53be5f38a786a789/solidjs-2-async-solid-1.mp4 660x390)

#### `<Loading on={...}>`: 対象の切替時にフォールバックを再表示する

一度コンテンツを表示した `<Loading>` は、2 回目以降の更新ではフォールバックを表示しません。`on` prop に式を渡すと、その式が読む値が変わったときに、配下にまだ解決していない非同期処理があれば再び `fallback` を表示します。

```tsx
<Loading on={accountId()} fallback={<AccountSkeleton />}>
  <AccountPanel id={accountId()} />
</Loading>
```

なお、`<Loading on={...}>` の外でも同じ非同期データを読んでいると、外側の読み取りが更新を保持し続けてフォールバックが表示されない点に注意してください（開発モードでは `LOADING_ON_OUTSIDE_HOLD` が報告されます）。

#### `createDeferred`: 遅いパネルだけを Hold から切り離す

ダッシュボードに極端に遅いパネルが 1 つだけ含まれていると、デフォルトの Hold では速いパネルまで遅いパネルの完了を待たされます。そのような独立したパネルには、`createMemo` の代わりに `createDeferred` を使います。

`createDeferred` は、データ取得の定義側で「この再取得のために他の更新を待たせない」と指定する API です。初回のみ `<Loading>` へフォールバックし、2 回目以降は他のパネルが先に切り替わったあとで遅れて追いつきます。

```tsx
function AuditPanel(props: { period: string }) {
  const entries = createDeferred(() => fetchAudit(props.period));
  return (
    <ul class={{ stale: isPending(entries) }}>
      <For each={entries()}>{(entry) => <li>{entry.text}</li>}</For>
    </ul>
  );
}
```

### `<Errored>` によるエラー捕捉と自動復帰

非同期処理が reject された場合は、`<ErrorBoundary>` に代わる `<Errored>` 境界がエラーを捕捉します。エラーが捕捉されると子要素の代わりに `fallback` が表示されます。`fallback` を関数にすると捕捉したエラーを取り出す `error()` と再試行用の `reset` を受け取れます。

```tsx
<Errored
  fallback={(error, reset) => (
    <section role="alert">
      <p>{String(error())}</p>
      <button type="button" onClick={reset}>
        再試行
      </button>
    </section>
  )}
>
  <Loading fallback={<p>読み込み中...</p>}>
    <ProductDetail id={productId()} />
  </Loading>
</Errored>
```

`<Errored>` で特徴的なのは、エラーも `<Loading>` と同じくグラフの一状態として扱われる点です。一度エラーになっても上流の `productId` が切り替わるか `refresh` が成功すれば、`reset` を呼ばなくても自動で元のコンテンツへ復帰します。また `reset` 関数もコンポーネントツリーを強制再マウントするのではなく、失敗した上流のデータソースを再実行します。

次のデモでは、通信に失敗する `Error` タブを選んだあと、「再試行」ボタンを押さずに `Backend` タブへ切り替えています。

!v(https://videos.ctfassets.net/in6v9lxmm5c8/456tbXP3RhxM85lhFqy8Im/cdb07649117288c932093eedb796abe2/solidjs-2-async-solid-2.mp4 660x390)

失敗時は `<Errored>` のフォールバックへ切り替わり、別のタブを選んで上流のシグナルが変わると `reset` を呼ばずに自動で復帰していることがわかります。

## 書き込みと楽観的更新：`action`・`createOptimisticStore`・`refresh`

読み取りは入力シグナルを変えるだけでリアクティブグラフが自動的に再取得してくれますが、データの作成・更新・削除といった書き込みは事情が異なります。クリック直後に UI を仮更新し、サーバー通信を挟んで応答後に確定データと突き合わせ、失敗したら元の状態へ戻すといった具合にサーバー通信の前後に状態更新がまたがるためです。

[Async Solid の解説第 2 回（Write Sync, Run Async）](https://www.solidjs.com/blog/async-solid-write-sync-run-async)で説明されているとおり、Solid 2.0 はローカル状態を更新するいつものコードをそのまま楽観的更新として使える設計です。Solid 2.0 では、次の 3 つを組み合わせて書き込みを記述します。

- `createOptimistic` / `createOptimisticStore`: 確定データの取得関数と初期値を持ち、`action` 内の書き込みを仮の変更として即座に表示する
- `action`: ジェネレータ関数を 1 つのトランザクションとして実行し、楽観的更新からサーバー通信、再取得までを結び付ける
- `refresh`: 入力が変わっていないソースを再実行し、確定データと突き合わせる

タスクを追加するコードは次の形になります。

```ts
import { action, createOptimisticStore, createSignal, refresh } from "solid-js";

type Task = { id: string; title: string; done: boolean; pending?: boolean };

async function createTask(projectId: string, task: Task): Promise<void> {
  const res = await fetch(`/api/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify(task),
  });
  if (!res.ok) throw new Error("タスクの保存に失敗しました");
}

const [tasks, setTasks] = createOptimisticStore<Task[]>(
  () => fetchTasks(projectId()),
  [],
);

const addTask = action(function* (title: string) {
  const newTask: Task = { id: crypto.randomUUID(), title, done: false };
  // 1. 仮の変更として即座に画面へ反映
  setTasks((list) => {
    list.push({ ...newTask, pending: true });
  });
  // 2. yield で Promise を待ち、トランザクション文脈を保ったまま再開
  yield createTask(projectId(), newTask);
  // 3. サーバー側の最新状態を再取得して整合を取る
  refresh(tasks);
});

const [saveError, setSaveError] = createSignal<string | null>(null);

// フォーム送信などのイベントハンドラから呼び出す
function handleAddTask(title: string) {
  setSaveError(null);
  // action の呼び出しは Promise を返すため、失敗は呼び出し側で受け取る
  addTask(title).catch((err) => {
    setSaveError(err instanceof Error ? err.message : String(err));
  });
}
```

`setTasks` による書き込みは元の確定データを直接書き換えず、一時的な仮の変更として扱われます。`action` が完了した時点で、成功・失敗を問わず仮の変更は自動的に取り除かれます。そのため、通信が失敗してもロールバック用のコードを書く必要がありません。成功したときは `refresh(tasks)` がサーバーの最新一覧を取得して差分のある箇所だけを更新するため、仮の変更とサーバー結果が一致していれば `pending: true` が消える最小限の更新だけで完了し、食い違いがあった箇所だけはサーバーの確定値へ自動的に差し替わります。

次のデモでは、成功するタスクの追加に続けて、保存に失敗するタスクを追加しています。追加直後の破線表示と、失敗した瞬間の挙動に注目してください。

!v(https://videos.ctfassets.net/in6v9lxmm5c8/6yeUw4L8QZajFVhitvAOtz/cd08cac0e46fad72685696a6e715b0ba/solidjs-2-async-solid-3.mp4 660x440)

どちらの入力も送信直後に「保存中...」付きで一覧へ現れ、成功した行は確定表示へ切り替わり、失敗した行はロールバック処理を書かずに自動で取り除かれています。

<details>
<summary>なぜ <code>async/await</code> ではなくジェネレータ（<code>function*</code>）なのか</summary>

`action` の引数に `function*` と `yield` を用いる構文は一見すると見慣れないかもしれません。この理由について、[解説第 2 回](https://www.solidjs.com/blog/async-solid-write-sync-run-async)と [`action` リファレンス](https://docs.solidjs.com/reference/solid-js/lifecycle-actions/action)では「現在の JavaScript には `await` を跨いで実行文脈を保持する仕組みがないため」と説明されています。TC39 で議論されている AsyncContext がブラウザへ広く普及するまでは、通常の `await` の後に続く処理はトランザクションの外側で実行されてしまいます。

ジェネレータであれば、ランタイム側が `yield` された Promise の解決を待ち、トランザクション文脈を復元したうえで次のステップを再開できます。なお、`const saved = yield ...` では TypeScript の仕様上 `saved` の型が推論されず `any` になるため、API の戻り値を型付きで受け取りたい場合は `async function*` の中で `await` した直後に裸の `yield;` を 1 行挟んでトランザクションへ復帰します。

```ts {6}
const addTask = action(async function* (title: string) {
  setTasks((list) => {
    list.push({ id: tempId, title, done: false, pending: true });
  });
  const saved = await api.createTask(title); // 型付きで結果を受け取る
  yield; // 以降の書き込み前にトランザクションへ復帰
  refresh(tasks);
  return saved;
});
```

</details>

### 楽観的予測を出さない `affects`

書き込みの結果を事前に予測したくない場合（サーバー側で再計算された金額を表示するなど）は、楽観的更新の代わりに [`affects(target, key?)`](https://docs.solidjs.com/reference/solid-js/lifecycle-actions/affects) を使います。`action` 内で対象のプロパティを宣言しておくと、値を書き換えずに `isPending` だけを `true` にできます。

```tsx
import { action, affects, isPending, refresh } from "solid-js";

const setQuantity = action(function* (id: string, quantity: number) {
  const item = items.find((item) => item.id === id);
  if (item) affects(item, "quantity");
  yield api.setQuantity(id, quantity);
  refresh(items);
});

// UI 側では元の値を保ったまま更新中表示だけを出せる
<span class={{ stale: isPending(() => item.quantity) }}>{item.quantity}</span>;
```

### `action` が失敗したときのエラー処理

`action` の中で捕捉されなかったエラーは `<Errored>` 境界には届きません。`action` の呼び出しは Promise を返すため、イベントハンドラ内で失敗を画面に表示したい場合は、ジェネレータ内の `try / catch` で扱うか、前述の `handleAddTask` のように呼び出し側の `.catch()` でエラー用シグナルへ書き込みます。`.catch()` を付けずに呼び出すと、保存の失敗は画面に何も表示されないまま未処理の Promise の拒否（unhandled rejection）になります。

## まとめ

- Solid 2.0 の Async Solid は、`createMemo` やストアの計算関数から `Promise` を返して解決済みの値として扱えるようにした
- JSX の props が遅延 getter として評価されるため、親で早くデータ取得を始め（Fetch High）、子の最小範囲だけ `<Loading>` で囲む（Block Low）構成を書ける
- 初回読み込みだけ `<Loading>` がフォールバックを出し、2 回目以降の更新は古い画面を保つ Hold モデルがデフォルトで動作する。この挙動を変更したい場合は `isPending`・`latest`・`<Loading on={key()}>`・`createDeferred` の 4 つで更新中の UI を制御する
- 書き込みは `createOptimistic` / `createOptimisticStore` とジェネレータベースの `action(function* ...)`、および `refresh` を組み合わせる。仮の変更の自動破棄によってロールバック処理を書かずに楽観的更新を実現する

## 参考

- [Solid 2.0 - The Long Hold](https://www.solidjs.com/blog/solid-2-0-the-long-hold)
- [Async Solid - Fetch High, Block Low](https://www.solidjs.com/blog/async-solid-fetch-high-block-low)
- [Async Solid - Write Sync, Run Async](https://www.solidjs.com/blog/async-solid-write-sync-run-async)
- [Async Solid - One Graph, Two Machines](https://www.solidjs.com/blog/async-solid-one-graph-two-machines)
- [SolidJS Documentation - Async reactivity](https://docs.solidjs.com/concepts/async-reactivity)
- [SolidJS Documentation - Boundaries](https://docs.solidjs.com/concepts/boundaries)
- [SolidJS Documentation - Mutations](https://docs.solidjs.com/concepts/mutations)
- [SolidJS Documentation - action](https://docs.solidjs.com/reference/solid-js/lifecycle-actions/action)
- [SolidJS Documentation - SILENT_HOLD / LONG_HOLD](https://docs.solidjs.com/reference/solid-js/diagnostics/long-hold)
- [Solid 2.0 RC: The Big `<Reveal>` (GitHub Discussions #2995)](https://github.com/solidjs/solid/discussions/2995)
- [Async React Working Group (reactwg/async-react)](https://github.com/reactwg/async-react)
