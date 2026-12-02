---
id: 1Ycc_PbWdB-0koMDvb4-I
title: "Effect ベースの UI ライブラリ Effect UI を試してみる"
slug: "try-effect-ui"
about: "Effect UI は Effect と Elm Architecture を組み合わせた TypeScript 製の UI ライブラリです。この記事ではタスク管理アプリを作りながら、Model・Message・update・view による状態遷移、Command と Layer を使った非同期処理、ヘッドレス UI の Dialog、そしてブラウザ不要のテストハーネスによる検証までを試します。"
createdAt: "2026-12-01T19:29+09:00"
updatedAt: "2026-12-01T19:29+09:00"
tags: ["TypeScript", "Effect-TS"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/3hMLaJpnScanayfr0MphE/c62b4d95b965e75e98f0b6996fb933bf/monjayaki_24131-768x630.png"
  title: "もんじゃ焼きのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "Effect UI を利用する TypeScript プロジェクトで、`strict: true` とあわせて `tsconfig.json` で有効にする必要があるオプションはどれですか？"
      answers:
        - text: "noUncheckedIndexedAccess"
          correct: false
          explanation: "配列インデックスアクセスを厳密化するオプションであり、記事では Effect UI の必須設定として挙げられていません。"
        - text: "exactOptionalPropertyTypes"
          correct: true
          explanation: "記事で紹介した公式 README の Requirements で、`strict` とあわせて `exactOptionalPropertyTypes` を有効にすることが要件として挙げられています。"
        - text: "verbatimModuleSyntax"
          correct: false
          explanation: "インポート構文の変換を制御するオプションであり、Effect UI の必須要件として挙げられているのは `exactOptionalPropertyTypes` です。"
        - text: "useUnknownInCatchVariables"
          correct: false
          explanation: "`strict: true` に含まれるオプションであり、記事で別途有効化が必要と説明されているのは `exactOptionalPropertyTypes` です。"
    - question: "Effect UI の `Command.Service` で、同じ `Command` が実行中に再度発行されたとき、前の実行を中断して新しい実行だけを採用する `mode` の指定はどれですか？"
      answers:
        - text: "concurrent"
          correct: false
          explanation: "`concurrent` はデフォルトの動作で、重複して発行された `Command` をすべて並行して実行します。"
        - text: "queue"
          correct: false
          explanation: "`queue` は前の実行が終わるまで順番に待機して直列に処理するモードです。記事の `AddTask` や `ToggleTask` で使用しています。"
        - text: "switch"
          correct: true
          explanation: "記事の `LoadTasks` で指定したとおり、`switch` は実行中に新しい実行が発行されると前の実行を自動で中断し、新しい実行だけを採用します。"
        - text: "replace"
          correct: false
          explanation: "記事では `Command.Service` の `mode` として `switch`・`queue`・`concurrent` の 3 つを紹介しており、`replace` は存在しません。"
    - question: "Effect UI に組み込まれているテストハーネス `Story` と `HtmlPlay` の使い分けとして正しいものはどれですか？"
      answers:
        - text: "`Story` は実ブラウザを起動して E2E テストを実行し、`HtmlPlay` は `update` 関数だけを単体テストする"
          correct: false
          explanation: "役割が逆であり、どちらも実ブラウザを起動せずに Node 環境で動作します。"
        - text: "`Story` も `HtmlPlay` も `vi.mock` で外部モジュールを差し替えることを前提に設計されている"
          correct: false
          explanation: "記事では `Story` は `Command` を手動で `resolve` し、`HtmlPlay` はテスト用 `Layer` を渡すため `vi.mock` のようなモジュールモックが不要と説明しています。"
        - text: "`HtmlPlay` は `Command` を実行せず手動で `resolve` する必要があり、`Story` は `TestHost` 上で `Layer` を実実行する"
          correct: false
          explanation: "役割が逆です。`Command` を実行せず手動で `resolve` するのは `Story` で、`TestHost` 上でテスト用 `Layer` を実行するのは `HtmlPlay` です。"
        - text: "`Story` は `update` に直接 `Message` を送って純粋関数として状態遷移と `Command` 発行を検証し、`HtmlPlay` は `TestHost` 上でテスト用 `Layer` を使い一連のユーザー操作を検証する"
          correct: true
          explanation: "記事のテスト節で実装したとおり、`Story` はビューやランタイムを起動せずにロジックを単体検証し、`HtmlPlay` は `TestHost` 上で `Layer` を差し替えて結合テストを行います。"
published: true
---

[Effect UI](https://ui.effect.website) は、TypeScript の型システムでエラーや非同期処理を扱うライブラリである [Effect](https://effect.website/) の上に構築された UI ライブラリです。Elm Architecture をコンポーネント単位で採用し、状態遷移を純粋関数に閉じ込めつつ、副作用や依存性注入、テスト実行環境までを 1 つのモデルに統合しています。

この記事ではタスク管理のミニアプリを実装しながら、Effect UI の基本構造から、非同期処理とエラーハンドリング、テストまでを紹介します。

!> 2026 年 12 月 1 日時点で Effect UI は Public Preview（実験的段階）であり、npm には未公開です。API は今後変更される可能性があります。

## Effect UI とは

[Effect-TS/ui](https://github.com/Effect-TS/ui) として開発されている Effect UI は、1 つひとつのコンポーネントを小さな [Elm Architecture](https://guide.elm-lang.org/architecture/) プログラムとして定義し、それらを組み合わせてアプリケーションを構築するライブラリです。

Elm Architecture は、関数型言語の Elm で生まれた UI の設計パターンであり、Redux や React の `useReducer` にも影響を与えています。画面の描画と状態変更を `Model`・`view`・`update` の 3 要素に分け、次の順序による一方通行のループで処理します。

1. `view` が現在の `Model` を受け取って画面を描画する
2. ボタンクリックなどの操作が起きると、起きた出来事を表す `Message` をランタイムへ送る
3. ランタイムが純粋関数である `update` に現在の `Model` と `Message` を渡し、`update` は「次の `Model`」と「実行してほしい副作用の宣言（`Command`）」を値として返す
4. ランタイムが `Model` を更新して再描画し、`Command` があれば実行してその結果も新たな `Message` として再び `update` へ渡す

html> elm-architecture

React の `useState` や `useEffect` ではイベントハンドラや副作用フックのあちこちに状態更新と非同期処理が散らばりやすいのに対し、Elm Architecture では状態が変わる入り口が純粋関数 `update` の 1 か所に集約されます。本家の Elm はアプリ全体で 1 つの大きな `Model` と `update` を持つのが基本ですが、Effect UI はこの仕組みをコンポーネント単位で持てるようにしています。

さらに Effect UI では、`props`、`Model`、`Message`、`events` をすべて Effect の `Schema` で定義します。この統一された定義を使ってメッセージログの記録、DevTools のタイムトラベル、サーバーサイドレンダリング（SSR）のシリアライズ、テスト時の入力生成までをフレームワーク側が処理します。

Effect UI の主なパッケージ構成は以下のとおりです。

- `@effect/ui`: ホスト非依存のコア。DOM 向けの `@effect/ui/html`、型安全ルーティング、クエリキャッシュ、Provider、SSR・ハイドレーション、テストハーネスなどを提供する
- `@effect/ui-kit`: 外部ランタイム依存ゼロで ARIA やキーボード操作を提供する 55 モジュールのヘッドレス UI 集（`Dialog`、`Select`、`Menu`、`Tabs`）を提供する
- `@effect/ui-devtools`: メッセージログやタイムトラベルを備え、MCP 経由で AI エージェントからも状態を参照・操作できるインスペクタ
- `@effect/ui-opentui` / `@effect/ui-native`: OpenTUI を使ったターミナル UI や、React Native の Fabric を直接描画するネイティブ向けホスト

:::info
Effect ベースの Elm 風フレームワークである [Foldkit](https://foldkit.dev/blog/foldkit-joins-effect) の作者 Devin Jameson 氏は、2026 年 11 月に Effect のコアメンテナーとして Effectful Technologies に参加しました。現在のフロントエンド開発は Effect UI で進められており、Effect UI は Foldkit が今後提供するフルスタックフレームワークのフロントエンド基盤になる予定です。
:::

## プロジェクトのセットアップ

今回は Vite と TypeScript の最小構成でタスク管理アプリを作成します。まずプロジェクトディレクトリを作り、依存関係をインストールします。

Effect UI のパッケージはまだ npm に公開されていないため、GitHub のコミットごとに自動生成される [pkg.pr.new](https://pkg.pr.new/~/Effect-TS/ui) のスナップショット URL を指定します。再現性を保つため、記事では 2026 年 11 月 30 日時点のコミット SHA（`9a74c82`）に固定しています。

```bash
mkdir try-effect-ui
cd try-effect-ui
npm init -y
```

`package.json` を ESM（`"type": "module"`）に設定し、スクリプトと依存関係を記述します。

```json:package.json
{
  "name": "try-effect-ui",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@effect/ui": "https://pkg.pr.new/Effect-TS/ui/@effect/ui@9a74c82",
    "@effect/ui-kit": "https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@9a74c82",
    "effect": "^4.1.6"
  },
  "devDependencies": {
    "@effect/vitest": "^4.1.6",
    "typescript": "^5.9.3",
    "vite": "^8.3.6",
    "vitest": "^5.1.1"
  }
}
```

設定したら依存関係をインストールします。

```bash
npm install
```

続いて `tsconfig.json` を作成します。Effect UI の [README](https://github.com/Effect-TS/ui#requirements) では、すべてのエントリポイントで `strict: true` と `exactOptionalPropertyTypes: true` の両方を有効にすることが要件として挙げられています。

```json:tsconfig.json {7-8}
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "exactOptionalPropertyTypes": true,
    "noEmit": true,
    "skipLibCheck": true,
    "allowImportingTsExtensions": true,
    "isolatedModules": true
  },
  "include": ["src"]
}
```

マウント先の `index.html` も用意しておきます。

```html:index.html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Effect UI タスク管理</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## Elm Architecture でコンポーネントを定義する

今回のタスク管理アプリでは、以下の 3 つの操作を実装します。

- 起動時のタスク一覧の非同期取得
- `Dialog` を開いての新規タスク追加
- 各タスクの完了・未完了の切り替え

まずはドメインモデルと Typed Error（以下、型付きエラー）を `src/domain.ts` に定義します。型付きエラーとは、処理が失敗したときに起こり得るエラーの種類を関数の戻り値の型に含め、コンパイル時に追跡できるようにする仕組みです。たとえばタスク追加の戻り値を `Effect.Effect<Task, TaskError>` と定義すると、「成功したら `Task`、空タイトルなどの失敗時は `TaskError` になる」ことが型レベルで明示され、エラー処理の漏れを防げます。Effect UI の状態やメッセージに載せるデータとあわせて `Schema` で定義します。

```ts:src/domain.ts
import { Schema } from "effect"

export const Task = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  completed: Schema.Boolean
})

export type Task = typeof Task.Type

export class TaskError extends Schema.TaggedError<TaskError>()("TaskError", {
  reason: Schema.String
}) {}
```

`Task` はタスク 1 件の構造を、`TaskError` は一覧取得や追加・更新が失敗したときの型付きエラーを表します。`Schema.TaggedError` を使うことで、`_tag: "TaskError"` を持つエラーとして Effect の型レベルで追跡でき、処理し忘れをコンパイルエラーとして検出できます。

### Model と Message の設計

Effect UI では、コンポーネントの `Model` と `Message` を `Schema` と `UiSchema.TaggedEnum` で宣言します。公式の命名規約では、`Message` は「状態を変えろ」という命令（`AddTask` や `SetLoading` など）ではなく、「何が起きたか」を過去形の動詞から始める事実として書きます。たとえばユーザー操作は `ClickedRetryLoad` や `UpdatedDraftTitle`、非同期処理の結果は `SucceededAddTask` や `FailedAddTask` のように表し、その事実を受けて状態をどう変えるかは `update` が判断します。先頭で `import` している `TaskService` は次の節で作成します。

```ts:src/TaskApp.ts {8-14, 16-29}
import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Dialog } from "@effect/ui-kit"
import { Effect, Layer, Schema } from "effect"
import { Task } from "./domain.ts"
import { TaskService } from "./TaskService.ts"

export const TaskAppModel = Schema.Struct({
  tasks: Schema.Array(Task),
  loadError: Schema.NullOr(Schema.String),
  dialogOpen: Schema.Boolean,
  draftTitle: Schema.String,
  formError: Schema.NullOr(Schema.String)
})

export const TaskAppMessage = UiSchema.TaggedEnum({
  SucceededLoadTasks: { tasks: Schema.Array(Task) },
  FailedLoadTasks: { reason: Schema.String },
  ClickedRetryLoad: {},
  RequestedOpenAddDialog: {},
  RequestedCloseAddDialog: {},
  UpdatedDraftTitle: { title: Schema.String },
  SubmittedAddTask: {},
  SucceededAddTask: { task: Task },
  FailedAddTask: { reason: Schema.String },
  ClickedToggleTask: { id: Schema.String },
  SucceededToggleTask: { task: Task },
  FailedToggleTask: { reason: Schema.String }
})
```

`TaskAppModel` には `isLoading` や `isSubmitting` のような読み込み中フラグを持たせていません。Effect UI では `view` の引数 `h` にある `h.isRunning(LoadTasks)` や `h.isRunning(AddTask)` で対象 `Command` が実行中かを直接取得できるため、読み込み中表示やボタンの無効化といった表示の切り替えに専用のフラグは不要なためです。

## `Command.Service` と `Layer` で非同期処理とエラーを扱う

Elm Architecture の `update` は純粋関数であり、I/O やタイマーを直接実行しません。Effect UI では外部とのやり取りを Effect の `Context.Service` と `Layer` に分離し、コンポーネントから呼び出す副作用を `Command.Service` として切り出します。

`Context.Service` はどんな操作ができるかというサービスのインターフェースを定義し、`Layer` はそのサービスを実際にどう動かすかという具体的な実装を組み立てて外から差し込む（依存性注入する）仕組みです。サービスの定義と実装を `Layer` で分けておくと、コンポーネント側のコードを一切変えずに、ブラウザ実行時とテスト時で裏側の振る舞いだけを差し替えられます。

まず、タスクの取得・追加・完了切り替えを担う `TaskService` を `src/TaskService.ts` に作成します。今回は用途ごとに実装を切り替えられるよう、次の 3 つの `Layer` を用意します。

- `layerBrowser`: ブラウザでの動作確認用。`Effect.sleep` で非同期の遅延を入れ、読み込み中表示や送信中のボタン制御を確かめる
- `layerMemory`: 正常系や入力エラーのテスト用。遅延なしのインメモリ実装とし、テストを高速かつ決定論的に実行する
- `layerFailOnce`: 一覧取得のエラー表示と再試行を検証するテスト用。初回の一覧取得だけ `TaskError` で失敗し、再試行で成功する挙動を再現する

```ts:src/TaskService.ts {10-13, 54, 88}
import { Context, Effect, Layer } from "effect"
import { Task, TaskError } from "./domain.ts"

export interface TaskServiceApi {
  readonly list: Effect.Effect<ReadonlyArray<Task>, TaskError>
  add(title: string): Effect.Effect<Task, TaskError>
  toggle(id: string): Effect.Effect<Task, TaskError>
}

export class TaskService extends Context.Service<TaskService, TaskServiceApi>()(
  "app/TaskService"
) {
  static readonly layerBrowser = Layer.sync(TaskService, () => {
    let tasks: Array<Task> = [
      { id: "task-1", title: "Effect UI の基本構造を確認する", completed: true },
      { id: "task-2", title: "Command と Layer で非同期処理を書く", completed: false },
      { id: "task-3", title: "Dialog を組み込んで操作を試す", completed: false }
    ]
    let nextId = 4

    return TaskService.of({
      list: Effect.gen(function*() {
        yield* Effect.sleep("250 millis")
        return [...tasks]
      }),
      add: (title) =>
        Effect.gen(function*() {
          yield* Effect.sleep("200 millis")
          const trimmed = title.trim()
          if (trimmed.length === 0) {
            return yield* new TaskError({ reason: "タスク名を入力してください" })
          }
          const created: Task = {
            id: `task-${nextId++}`,
            title: trimmed,
            completed: false
          }
          tasks = [...tasks, created]
          return created
        }),
      toggle: (id) =>
        Effect.gen(function*() {
          const target = tasks.find((task) => task.id === id)
          if (target === undefined) {
            return yield* new TaskError({ reason: "対象のタスクが見つかりません" })
          }
          const updated: Task = { ...target, completed: !target.completed }
          tasks = tasks.map((task) => (task.id === id ? updated : task))
          return updated
        })
    })
  })

  static readonly layerMemory = (seed: ReadonlyArray<Task>) =>
    Layer.sync(TaskService, () => {
      let tasks: Array<Task> = [...seed]
      let nextId = seed.length + 1

      return TaskService.of({
        list: Effect.sync(() => [...tasks]),
        add: (title) =>
          Effect.suspend(() => {
            const trimmed = title.trim()
            if (trimmed.length === 0) {
              return Effect.fail(new TaskError({ reason: "タスク名を入力してください" }))
            }
            const created: Task = {
              id: `task-${nextId++}`,
              title: trimmed,
              completed: false
            }
            tasks = [...tasks, created]
            return Effect.succeed(created)
          }),
        toggle: (id) =>
          Effect.suspend(() => {
            const target = tasks.find((task) => task.id === id)
            if (target === undefined) {
              return Effect.fail(new TaskError({ reason: "対象のタスクが見つかりません" }))
            }
            const updated: Task = { ...target, completed: !target.completed }
            tasks = tasks.map((task) => (task.id === id ? updated : task))
            return Effect.succeed(updated)
          })
      })
    })

  static readonly layerFailOnce = (reason: string, seed: ReadonlyArray<Task>) =>
    Layer.sync(TaskService, () => {
      let failed = false
      let tasks: Array<Task> = [...seed]

      return TaskService.of({
        list: Effect.suspend(() => {
          if (!failed) {
            failed = true
            return Effect.fail(new TaskError({ reason }))
          }
          return Effect.succeed([...tasks])
        }),
        add: (title) =>
          Effect.suspend(() => {
            const created: Task = {
              id: `task-${tasks.length + 1}`,
              title: title.trim(),
              completed: false
            }
            tasks = [...tasks, created]
            return Effect.succeed(created)
          }),
        toggle: (id) =>
          Effect.suspend(() => {
            const target = tasks.find((task) => task.id === id)
            if (target === undefined) {
              return Effect.fail(new TaskError({ reason: "対象のタスクが見つかりません" }))
            }
            const updated: Task = { ...target, completed: !target.completed }
            tasks = tasks.map((task) => (task.id === id ? updated : task))
            return Effect.succeed(updated)
          })
      })
    })
}
```

`Layer.sync` は `Layer` が構築されるたびに同期的な関数を実行してサービスを新しく生成する関数です。後述するテストでは `it.layer` に `{ buildPerTest: true }` を指定してテストごとに `Layer` を構築し直すため、各テストは初期状態の `tasks` から始まります。

また、`layerMemory` と `layerFailOnce` で使っている `Effect.suspend` は処理の評価を Effect の実行時まで先送りする関数で、メソッドを呼んだ瞬間ではなくランタイムが実際に実行したタイミングで最新の `tasks` を参照するようにしています。

次に、コンポーネントから `TaskService` を呼び出すための副作用を、`Command.Service` を使って先ほどの `src/TaskApp.ts` の末尾に追記します。`Command.Service` は、コンポーネントがランタイムへ依頼する副作用の仕様を宣言し、実際の処理本体を `Layer` として切り離すためのクラスです。コンポーネントは `TaskService` を直接呼ばずに `Command` を値として返すだけになるため、後続のテストで副作用を止めたり実装を差し替えたりできます。

```ts:src/TaskApp.ts {1-7, 8, 13-16, 25-27}
export class LoadTasks extends Command.Service<LoadTasks>()(
  "tasks/LoadTasks",
  {
    success: TaskAppMessage,
    mode: "switch"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const service = yield* TaskService
      return () =>
        service.list.pipe(
          Effect.match({
            onSuccess: (tasks) => TaskAppMessage.SucceededLoadTasks({ tasks }),
            onFailure: (error) => TaskAppMessage.FailedLoadTasks({ reason: error.reason })
          })
        )
    })
  )
}

export class AddTask extends Command.Service<AddTask>()(
  "tasks/AddTask",
  {
    args: { title: Schema.String },
    success: TaskAppMessage,
    mode: "queue"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const service = yield* TaskService
      return ({ title }) =>
        service.add(title).pipe(
          Effect.match({
            onSuccess: (task) => TaskAppMessage.SucceededAddTask({ task }),
            onFailure: (error) => TaskAppMessage.FailedAddTask({ reason: error.reason })
          })
        )
    })
  )
}

export class ToggleTask extends Command.Service<ToggleTask>()(
  "tasks/ToggleTask",
  {
    args: { id: Schema.String },
    success: TaskAppMessage,
    mode: "queue"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const service = yield* TaskService
      return ({ id }) =>
        service.toggle(id).pipe(
          Effect.match({
            onSuccess: (task) => TaskAppMessage.SucceededToggleTask({ task }),
            onFailure: (error) => TaskAppMessage.FailedToggleTask({ reason: error.reason })
          })
        )
    })
  )
}
```

`Command.Service` の定義は、前半の「仕様の宣言」と後半の「実装の結び付け（`this.toLayer`）」の 2 つに分かれています。

前半のオプションでは、副作用の入出力と同時実行のルールを指定します。

- `args`: `Command` 実行時に渡す引数の `Schema`
- `success`: 処理完了後にランタイムへ返す結果の `Schema`
- `mode`: 同じ `Command` が重複して発行されたときの同時実行制御。`LoadTasks` の `"switch"` は実行中の前の処理を自動中断して新しい実行を採用し、`AddTask` や `ToggleTask` の `"queue"` は前の実行が終わるまで順番に直列処理し、デフォルトの `"concurrent"` はすべて並行実行する

後半の `this.toLayer(...)` は、宣言した仕様に対して実際の処理本体を結びつけ、コンポーネントへ提供するための `Layer` を生成するメソッドです。`Layer` が構築されるタイミングで `yield* TaskService` により依存サービスを取り出し、引数を受け取って処理を実行する関数を返します。

`this.toLayer(...)` の中では、`Effect.match` を使って成功時と失敗時の両方を `Message` に変換しています。もし `TaskError` を `Message` に変換し忘れると、未処理のエラーが残っていることを TypeScript が検出し、`this.toLayer(...)` でコンパイルエラーになります。

## `init` と `update` で初期状態と状態遷移を定義する

Effect UI では、画面の描画・状態の更新・非同期処理の呼び出しを 1 つのコンポーネントの中に閉じ込めて独立させます。親画面やアプリ全体の状態に依存しないため、そのコンポーネントだけを取り出して単体でテストしたり、別の画面へそのまま組み込んだりできます。DOM 向けのコンポーネントは `Html.component` に名前と `Schema` を渡して定義し、`h.div` や `h.button` といった HTML 要素ビルダーが使える状態で組み立てます。

コンポーネントの振る舞いは、まず `init` と `update` で定義します。

- `init`: コンポーネントが初めてマウントされたときの初期状態（`Model`）と、起動時に実行したい `Command` を返す関数。ここでは空のタスク一覧を設定しつつ、初期データを読み込む `LoadTasks` を発行する
- `update`: 届いた `Message` ごとに「現在の `Model` をどう変更するか」と「追加で発行したい `Command`」を返す純粋関数。たとえば `SubmittedAddTask` を受け取ったら `AddTask` を発行し、`SucceededAddTask` が返ってきたらタスク配列へ追加してダイアログを閉じる

定義した `Model`、`Message`、`Command` を使って、同じく `src/TaskApp.ts` の末尾に追記します。単体テストでもそのまま扱えるよう、ここではまだ `Command` の実装 `Layer` を結びつけていない `TaskAppNoDeps` として定義します。

```ts:src/TaskApp.ts {8-15, 30-33, 43-44}
const TaskAppDef = Html.component({
  name: "TaskApp",
  model: TaskAppModel,
  message: TaskAppMessage
})

export const TaskAppNoDeps = TaskAppDef.make({
  init: ($) =>
    $.set({
      tasks: [],
      loadError: null,
      dialogOpen: false,
      draftTitle: "",
      formError: null
    }).run(LoadTasks.make()),

  update: {
    SucceededLoadTasks: ($, { tasks }) =>
      $.evolve({ tasks, loadError: null }),
    FailedLoadTasks: ($, { reason }) =>
      $.evolve({ loadError: reason }),
    ClickedRetryLoad: ($) =>
      $.evolve({ loadError: null }).run(LoadTasks.make()),
    RequestedOpenAddDialog: ($) =>
      $.evolve({ dialogOpen: true, draftTitle: "", formError: null }),
    RequestedCloseAddDialog: ($) =>
      $.evolve({ dialogOpen: false, formError: null }),
    UpdatedDraftTitle: ($, { title }) =>
      $.evolve({ draftTitle: title, formError: null }),
    SubmittedAddTask: ($) =>
      $.evolve({ formError: null }).run(
        AddTask.make({ title: $.model.draftTitle })
      ),
    SucceededAddTask: ($, { task }) =>
      $.evolve({
        tasks: (tasks) => [...tasks, task],
        dialogOpen: false,
        draftTitle: "",
        formError: null
      }),
    FailedAddTask: ($, { reason }) =>
      $.evolve({ formError: reason }),
    ClickedToggleTask: ($, { id }) =>
      $.run(ToggleTask.make({ id })),
    SucceededToggleTask: ($, { task }) =>
      $.evolve({
        tasks: (tasks) =>
          tasks.map((current) => (current.id === task.id ? task : current))
      }),
    FailedToggleTask: ($, { reason }) =>
      $.evolve({ loadError: reason })
  },
  // view は次の節で記述します
```

`update` はオブジェクト形式で各メッセージタグごとのハンドラを書きます。`TaskAppMessage` に定義したタグの 1 つでも欠けるとコンパイルエラーになるため、ハンドラの書き漏れを型チェックで検出できます。状態の更新には `$.evolve(...)` を使い、変更したいフィールドだけを指定します。戻り値に対して `.run(...)` をつなげると、状態更新と同時に `Command` の発行を宣言できます。

## HTML ビルダーで `view` を実装する

続いて画面を描画する `view` を実装します。Effect UI の `view` は JSX や独自のテンプレート構文を使わず、第 1 引数の HTML ビルダー `h` に対して `h.button.attr(...).class(...).on("click", ...).children(...)` のようにメソッドチェーンで要素を組み立てる点が特徴です。属性値やイベントのペイロードは TypeScript で厳密に型付けされており、`h.isRunning(LoadTasks)` のように `Command` の実行状態もビルダー経由で参照できます。

この `view` の中で、新規タスク追加モーダルに `@effect/ui-kit` の [`Dialog`](https://github.com/Effect-TS/ui/blob/main/packages/ui-kit/src/Dialog.ts) を組み込みます。`Dialog` はスタイルを持たないヘッドレス UI であり、アクセシビリティやフォーカス制御といった振る舞いだけをライブラリ側が担い、マークアップとスタイルは呼び出し側が `h` ビルダーで自由に記述します。

先ほどの `src/TaskApp.ts` にある `// view は次の節で記述します` の位置に続けて、`view` と `TaskApp` のエクスポートを記述します。

```ts:src/TaskApp.ts {5-11, 17-24, 31-43, 84-90}
  view: (h, model) =>
    h.main.class("app").children(
      h.header.class("app-header").children(
        h.h1("タスク管理"),
        Dialog(h, {
          props: { open: model.dialogOpen },
          onEmit: {
            RequestedOpen: () => TaskAppMessage.RequestedOpenAddDialog(),
            RequestedClose: () => TaskAppMessage.RequestedCloseAddDialog(),
            Settled: () => undefined
          },
          view: (dialog) =>
            h.div(
              dialog.trigger(
                h.button.attr("type", "button").class("primary-button")
              ).children("タスクを追加"),
              dialog.portal(h.div)?.children(
                dialog.backdrop(h.div.class("dialog-backdrop")),
                dialog.viewport(h.div.class("dialog-viewport")).children(
                  dialog.popup(h.div.class("dialog-popup")).children(
                    dialog.title(h.h2.class("dialog-title")).children("新しいタスク"),
                    dialog.description(h.p.class("dialog-description")).children(
                      "タスク名を入力して追加ボタンを押してください。"
                    ),
                    h.form.class("dialog-form").on(
                      "submit",
                      TaskAppMessage.SubmittedAddTask()
                    ).children(
                      h.label.class("field-label").children(
                        "タスク名",
                        dialog.initialFocus(
                          h.input
                            .attrs({
                              type: "text",
                              name: "title",
                              placeholder: "例: テストを書く"
                            })
                            .class("text-input")
                            .value(model.draftTitle)
                            .on("input", ({ value }) =>
                              TaskAppMessage.UpdatedDraftTitle({ title: value })
                            )
                        )
                      ),
                      model.formError !== null &&
                        h.p.attr("role", "alert").class("error-message").children(
                          model.formError
                        ),
                      h.div.class("dialog-actions").children(
                        dialog.close(
                          h.button.attr("type", "button").class("secondary-button")
                        ).children("キャンセル"),
                        h.button
                          .attr("type", "submit")
                          .class("primary-button")
                          .disabled(h.isRunning(AddTask))
                          .children(h.isRunning(AddTask) ? "追加中..." : "追加")
                      )
                    )
                  )
                )
              )
            )
        })
      ),

      h.isRunning(LoadTasks) &&
        h.p.attr("role", "status").class("status-message").children("読み込み中..."),

      model.loadError !== null &&
        h.div.class("error-banner").children(
          h.p.attr("role", "alert").children(model.loadError),
          h.button
            .attr("type", "button")
            .class("secondary-button")
            .on("click", TaskAppMessage.ClickedRetryLoad())
            .children("再試行")
        ),

      !h.isRunning(LoadTasks) && model.loadError === null &&
        h.ul.class("task-list").children(
          ...model.tasks.map((task) =>
            h.li.key(task.id).class("task-item", task.completed && "completed").children(
              h.button
                .attr("type", "button")
                .attr("aria-label", `${task.title} の完了を切り替え`)
                .attr("aria-pressed", task.completed ? "true" : "false")
                .class("task-toggle")
                .on("click", TaskAppMessage.ClickedToggleTask({ id: task.id }))
                .children(task.completed ? "完了" : "未完了"),
              h.span.class("task-title").children(task.title)
            )
          )
        )
    )
})
```

このコードには、Effect UI の `view` ならではの構文がいくつか現れています。

- `h.isRunning(LoadTasks)` / `h.isRunning(AddTask)`: 対象の `Command` が実行中またはキュー待機中かを `boolean` で返す。`Model` に `isLoading` のようなフラグを持たなくても、読み込み中メッセージの表示や送信ボタンの `.disabled(...)` 制御を書ける
- `.class("task-item", task.completed && "completed")`: `.class(...)` は複数引数を受け取り、`false`・`null`・`undefined` を自動で無視する
- `h.h1("タスク管理")`: 属性やイベントが不要な要素は `.children(...)` を省略して直接呼び出せる
- `h.form.on("submit", ...)` と `h.input.on("input", ({ value }) => ...)`: イベントハンドラには `Message` 自体、または整形済みのペイロードから `Message` を返す関数を渡す。`submit` は標準で `preventDefault` され、`input` は生 DOM イベントではなく `{ value }` を直接受け取れる
- `h.button.attr("aria-pressed", ...)`: 属性名ごとに許可される値の型が決まっており、`aria-pressed` は `"true" | "false" | "mixed"`（`AriaTristate`）以外はコンパイルエラーになる
- `dialog.portal(h.div)?.children(...)`: ダイアログが閉じているあいだ `dialog.portal(h.div)` が `undefined` を返すため、オプショナルチェーンでそのまま表示・非表示を切り替えられる

最後に `Component.provide` を使って `TaskAppNoDeps` に各 `Command` の実装 `Layer` を結びつけます。残る `TaskService` の `Layer` だけを外から渡す構成にすることで、結合テストとブラウザ実行で実装を差し替えられます。

```ts:src/TaskApp.ts
export const TaskApp = TaskAppNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(LoadTasks.layer, AddTask.layer, ToggleTask.layer)
  )
)
```

最後にブラウザへのマウント処理と最小限のスタイルを作成します。

```ts:src/main.ts
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import { TaskApp } from "./TaskApp.ts"
import { TaskService } from "./TaskService.ts"
import "./styles.css"

const Main = BrowserHost.mount(
  TaskApp,
  {},
  document.getElementById("app")!
).pipe(Layer.provide(TaskService.layerBrowser))

Layer.launch(Main).pipe(Effect.runFork)
```

<details>
<summary><code>src/styles.css</code> のコード</summary>

```css:src/styles.css {126-138}
:root {
  color-scheme: light;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.5;
  color: #1f2937;
  background-color: #f9fafb;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 2rem 1rem;
}

.app {
  max-width: 600px;
  margin: 0 auto;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 1.5rem;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.app-header h1 {
  margin: 0;
  font-size: 1.375rem;
}

.primary-button,
.secondary-button,
.task-toggle {
  font: inherit;
  border-radius: 8px;
  padding: 0.5rem 0.9rem;
  cursor: pointer;
}

.primary-button {
  background: #111827;
  color: #ffffff;
  border: 1px solid #111827;
}

.primary-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.secondary-button {
  background: #ffffff;
  color: #374151;
  border: 1px solid #d1d5db;
}

.task-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.task-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.task-item.completed .task-title {
  text-decoration: line-through;
  color: #6b7280;
}

.task-toggle {
  min-width: 4.5rem;
  font-size: 0.875rem;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  color: #111827;
}

.task-item.completed .task-toggle {
  background: #ecfdf5;
  border-color: #6ee7b7;
  color: #065f46;
}

.status-message {
  color: #4b5563;
  margin: 1rem 0;
}

.error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.error-banner p,
.error-message {
  margin: 0;
  color: #b91c1c;
  font-size: 0.875rem;
}

.dialog-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(17, 24, 39, 0.45);
}

.dialog-viewport {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
}

.dialog-popup {
  width: min(440px, 100%);
  background: #ffffff;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.16);
}

.dialog-title {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
}

.dialog-description {
  margin: 0 0 1rem;
  color: #4b5563;
  font-size: 0.9rem;
}

.dialog-form {
  display: grid;
  gap: 0.85rem;
}

.field-label {
  display: grid;
  gap: 0.4rem;
  font-size: 0.9rem;
  font-weight: 500;
}

.text-input {
  font: inherit;
  padding: 0.55rem 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.25rem;
}
```

</details>

## `Story` と `HtmlPlay` で状態遷移と非同期処理をテストする

Effect UI は外部ライブラリを組み合わせずに済むよう、テストハーネスを本体に内蔵しています。公式ドキュメントの [Testing `@effect/ui` components](https://github.com/Effect-TS/ui/blob/main/ai-docs/src/10_ui/50_testing.ts) では、検証したい粒度に応じて 3 種類を使い分けます。

- `Story`: ビューもランタイムも起動せず、`update` へ直接 `Message` を送って `Model` の変化と発行される `Command` を純粋関数として検証する
- `HtmlScene`: 1 コンポーネントの `view` に対してクリックや入力を送り、描画結果と `Command` の発行を検証する
- `HtmlPlay` + `TestHost`: メモリ上の仮想ホストに子コンポーネントや `Layer` ごとマウントし、実際の `Command` をテスト用 `Layer` に対して実行しながら一連のユーザー操作を検証する

ここでは、`Story` による状態遷移の単体テストと、`HtmlPlay` + `TestHost` による結合テストの 2 本を書いて動かします。

### `Story` で純粋な状態遷移と `Command` 発行を検証する

`src/TaskApp.story.test.ts` では、`Layer` を差し込む前の `TaskAppNoDeps` を使い、次のメソッドを組み合わせて状態遷移を検証します。

- `Story.make`: コンポーネントの `init` を実行し、テスト用に操作・観察するためのインスタンスを作成する
- `send`: `update` へ `Message` を送って状態を 1 ステップ進める。更新後の状態は `s.model` から参照でき、`update` が返した `Command` は実行されず保留状態になる
- `expectExact`: 保留状態になった `Command` が期待どおりの種類であることを検証する
- `resolve`: 保留中の `Command` に対して結果の `Message` を手動で返し、その後の `update` を進める

```ts:src/TaskApp.story.test.ts {19-23, 31-35}
import { Story } from "@effect/ui/testing"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import type { Task } from "./domain.ts"
import {
  AddTask,
  LoadTasks,
  TaskAppMessage,
  TaskAppNoDeps
} from "./TaskApp.ts"

const initialTasks: ReadonlyArray<Task> = [
  { id: "task-1", title: "仕様を読む", completed: false }
]

describe("TaskApp Story", () => {
  it.effect("初期読み込みからタスク追加まで状態を遷移させる", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(TaskAppNoDeps, {})

      s.expectExact(LoadTasks)
      s.resolve(LoadTasks, TaskAppMessage.SucceededLoadTasks({ tasks: initialTasks }))
      assert.deepStrictEqual(s.model.tasks, initialTasks)

      s.send(TaskAppMessage.RequestedOpenAddDialog())
      assert.isTrue(s.model.dialogOpen)

      s.send(TaskAppMessage.UpdatedDraftTitle({ title: "テストを書く" }))
      assert.strictEqual(s.model.draftTitle, "テストを書く")

      s.send(TaskAppMessage.SubmittedAddTask()).expectExact(AddTask)
      assert.deepStrictEqual(s.pending[0]?.command.args, { title: "テストを書く" })

      const created: Task = { id: "task-2", title: "テストを書く", completed: false }
      s.resolve(AddTask, TaskAppMessage.SucceededAddTask({ task: created }))

      assert.isFalse(s.model.dialogOpen)
      assert.strictEqual(s.model.draftTitle, "")
      assert.strictEqual(s.model.tasks.length, 2)
      assert.deepStrictEqual(s.model.tasks[1], created)
    })
  )

  it.effect("タスク追加が失敗したらダイアログを開いたままエラーを保持する", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(TaskAppNoDeps, {})
      s.expectExact(LoadTasks).resolve(
        LoadTasks,
        TaskAppMessage.SucceededLoadTasks({ tasks: [] })
      )

      s.send(TaskAppMessage.RequestedOpenAddDialog())
      s.send(TaskAppMessage.SubmittedAddTask()).expectExact(AddTask)
      s.resolve(
        AddTask,
        TaskAppMessage.FailedAddTask({ reason: "タスク名を入力してください" })
      )

      assert.isTrue(s.model.dialogOpen)
      assert.strictEqual(s.model.formError, "タスク名を入力してください")
    })
  )
})
```

`Story.make` はスコープ付き Effect として動き、テスト終了時に未解決の `Command` や未確認のイベントが残っていると自動で失敗します。たとえば `init` で発行した `LoadTasks` を `resolve` せずに放置するとテストが落ちるので、意図しない状態遷移の漏れを検出できます。

### `HtmlPlay` とテスト用 `Layer` でユーザー操作を検証する

続いて `src/TaskApp.play.test.ts` を作成します。`@effect/vitest` の `it.layer` に `TaskService.layerMemory` や `TaskService.layerFailOnce` を `TestHost.layer()` と合成して渡すことで、`vi.mock` のようなモジュールモックを使わずにブラウザなしで一連の操作をテストできます。テストでは主に次のメソッドを使います。

- `HtmlPlay.make`: 仮想ホスト上にコンポーネントをマウントし、操作・検証用のインスタンスを作成する
- `HtmlLocator.role` / `Locator.text`: 操作や検証の対象となる要素を、ARIA ロールとアクセシブルネーム、またはテキストで指定する
- `play.click` / `play.type`: 要素へのクリックや文字入力を送り、`Command` の完了と再描画まで待機する
- `play.expect`: 要素の表示・非表示、テキスト、属性などを検証する

```ts:src/TaskApp.play.test.ts {13-16, 23-29, 67-72}
import { HtmlLocator, HtmlPlay } from "@effect/ui/html/testing"
import { Locator, TestHost } from "@effect/ui/testing"
import { it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import type { Task } from "./domain.ts"
import { TaskApp } from "./TaskApp.ts"
import { TaskService } from "./TaskService.ts"

const seedTasks: ReadonlyArray<Task> = [
  { id: "task-1", title: "仕様を読む", completed: false }
]

it.layer(
  TaskService.layerMemory(seedTasks).pipe(Layer.provideMerge(TestHost.layer())),
  { buildPerTest: true }
)("TaskApp Play (正常系と入力エラー)", (it) => {
  it.effect("Dialog を開いてタスクを追加し、完了状態を切り替える", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(TaskApp, {})

      yield* play.expect(Locator.text("仕様を読む")).toExist()

      yield* play.click(HtmlLocator.role("button", { name: "タスクを追加" }))
      const dialog = HtmlLocator.role("dialog", { name: "新しいタスク" })
      yield* play.expect(dialog).toExist()

      const input = HtmlLocator.role("textbox", { name: "タスク名" })
      yield* play.type(input, "Play テストを書く")
      yield* play.click(HtmlLocator.role("button", { name: "追加" }))

      yield* play.expect(dialog).toBeAbsent()
      yield* play.expect(Locator.text("Play テストを書く")).toExist()

      const toggleButton = HtmlLocator.role("button", {
        name: "仕様を読む の完了を切り替え"
      })
      yield* play.expect(toggleButton).toHaveAttributes({
        "aria-pressed": "false"
      })
      yield* play.click(toggleButton)
      yield* play.expect(toggleButton).toHaveAttributes({
        "aria-pressed": "true"
      })
    })
  )

  it.effect("空タイトルで送信するとダイアログ内にエラーを表示し、キャンセルで閉じられる", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(TaskApp, {})
      const dialog = HtmlLocator.role("dialog", { name: "新しいタスク" })

      yield* play.click(HtmlLocator.role("button", { name: "タスクを追加" }))
      yield* play.expect(dialog).toExist()

      yield* play.click(HtmlLocator.role("button", { name: "追加" }))
      yield* play.expect(HtmlLocator.role("alert")).toHaveText(
        "タスク名を入力してください"
      )
      yield* play.expect(dialog).toExist()

      yield* play.click(HtmlLocator.role("button", { name: "キャンセル" }))
      yield* play.expect(dialog).toBeAbsent()
    })
  )
})

it.layer(
  TaskService.layerFailOnce("一覧の取得に失敗しました", seedTasks).pipe(
    Layer.provideMerge(TestHost.layer())
  ),
  { buildPerTest: true }
)("TaskApp Play (一覧取得失敗と再試行)", (it) => {
  it.effect("初回取得が失敗したあと再試行で一覧を表示する", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(TaskApp, {})

      yield* play.expect(HtmlLocator.role("alert")).toHaveText(
        "一覧の取得に失敗しました"
      )

      yield* play.click(HtmlLocator.role("button", { name: "再試行" }))
      yield* play.expect(HtmlLocator.role("alert")).toBeAbsent()
      yield* play.expect(Locator.text("仕様を読む")).toExist()
    })
  )
})
```

型チェックと Vitest を実行します。Vitest の設定ファイルは不要です。

```bash
npm run typecheck
npm test
```

手元で実行すると、以下のようにテストがすべて通ることが確認できます。

```text
 ✓ src/TaskApp.story.test.ts (2 tests) 7ms
 ✓ src/TaskApp.play.test.ts (3 tests) 43ms

 Test Files  2 passed (2)
      Tests  5 passed (5)
   Start at  20:02:33
   Duration  474ms
```

## ブラウザで動作を確認する

最後に開発サーバーを起動し、実際のブラウザで動作を確認してみましょう。

```bash
npm run dev
```

ブラウザで表示すると、読み込み表示のあとに初期状態のタスク 3 件が表示されます。右上の「タスクを追加」ボタンを押すとモーダルが開き、タスクを追加するフォームが表示されます。

![タスク追加ダイアログが開き、タスク名入力欄に初期フォーカスが当たっている画面](https://images.ctfassets.net/in6v9lxmm5c8/7KfvQBK1VviOV7eRbeyz6r/abb10db6b278e8f53e2d2d4bc4172ce7/try-effect-ui-1.png)

タスクの追加や完了状態への切り替えも同様に確認できました。

![4 件目のタスクが追加され、2 件目のタスクが完了状態に切り替わった画面](https://images.ctfassets.net/in6v9lxmm5c8/5RfvihFtIkY5Mx8QTGubCm/6d4f12d44b9b3be104b909ee1efd24ff/try-effect-ui-2.png)

## まとめ

- Effect UI はコンポーネント単位の Elm Architecture を採用し、状態遷移を純粋関数 `update` に集約しつつ Effect の `Schema` で型安全に構築できる
- 非同期処理や外部サービスは `Command.Service` と `Layer` で分離でき、エラー処理の漏れを型チェックで防ぎながら実行環境ごとに実装を差し替えられる
- `view` は JSX を使わない型付き HTML ビルダーで記述でき、`@effect/ui-kit` を組み合わせることでアクセシビリティ対応のヘッドレス UI も同じ設計に統合できる
- 組み込みのテストハーネス（`Story` や `HtmlPlay`）により、テスト用 `Layer` を渡すだけで状態遷移からユーザー操作までをブラウザなしで高速に検証できる

## 参考

- [Effect UI](https://ui.effect.website)
- [Effect-TS/ui - GitHub](https://github.com/Effect-TS/ui)
- [Testing `@effect/ui` components - Effect-TS/ui](https://github.com/Effect-TS/ui/blob/main/ai-docs/src/10_ui/50_testing.ts)
- [@effect/ui-kit README - Effect-TS/ui](https://github.com/Effect-TS/ui/blob/main/packages/ui-kit/README.md)
- [Dialog.ts - @effect/ui-kit](https://github.com/Effect-TS/ui/blob/main/packages/ui-kit/src/Dialog.ts)
- [Foldkit Joins Effect - Foldkit Blog](https://foldkit.dev/blog/foldkit-joins-effect)
- [エラーや非同期処理をより安全に扱うための TypeScript ライブラリ Effect-TS](https://azukiazusa.dev/blog/typescript-library-for-safer-error-handling-and-async-operations-effect-ts/)
