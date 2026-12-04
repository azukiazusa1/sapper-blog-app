---
id: TuUjXSrqVT4x1ujzfrNDy
title: "独立モデルとミューテーション検証で仕様を守る TanStack Oracles 入門"
slug: "tanstack-oracles"
about: "AI コーディングエージェント時代の検証課題に対し、TanStack Oracles は仕様を law として定義し、独立した単純モデルと実実装を同じ操作履歴で突き合わせます。この記事では @tanstack/oracles の設計思想と、Vitest 上での oracleProperty・calibration・oracle-gaps CLI の実践例を紹介します。"
createdAt: "2026-12-04T13:56+09:00"
updatedAt: "2026-12-04T20:05+09:00"
tags: ["TanStack", "テスト"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/3Spbya2dH1j4JYqfEd9TIq/fc75348694c680cfd08d1c70c85dbed1/the-statue-of-Liberty_6645.png"
  title: "自由の女神のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "oracleProperty でランダム生成（generated）に加えて constructed histories と states を定義する目的として正しいものはどれですか？"
      answers:
        - text: "ランダム生成の試行回数を自動的に減らし、Vitest のテスト実行時間を短縮するため"
          correct: false
          explanation: "constructed histories は試行回数を減らす機能ではなく、固定シードやランダムシードのキャンペーンごとに追加のユニットとして実行されます。"
        - text: "観測トレースを意図的に改ざんし、check 関数が誤答を拒否できるかを検証するため"
          correct: false
          explanation: "観測トレースを意図的に改ざんして check 関数の検出力を検証するのは calibration の役割です。"
        - text: "ランダム生成だけでは滅多に到達しない境界条件を毎回確実に実行し、宣言した状態へ到達したかを検証するため"
          correct: true
          explanation: "記事の通り、ランダム生成では 0〜1 回しか踏まない境界条件でも、constructed histories と states を使えば毎回確実に到達させ、未到達なら失敗にできます。"
        - text: "同じ操作履歴を 2 回実行して観測トレースが完全一致するかどうかを自動検証するため"
          correct: false
          explanation: "同じ操作履歴を 2 回実行して観測トレースの一致を確認するのは、フレームワークが自動登録する determinism テストの役割です。"
    - question: "TanStack Oracles における calibration の仕組みとして正しい説明はどれですか？"
      answers:
        - text: "正常に通過する履歴の観測トレースへ意図的に誤答を混ぜ、指定した law が確実に拒否できるかを検証する"
          correct: true
          explanation: "記事で説明している通り、calibration は corrupt 関数などで観測結果へ誤答を混ぜ、指定した law で拒否できなければ calibration テスト自体を失敗させます。"
        - text: "本番ソースコードのコピーに対して < を <= へ変えるなどの変異を自動投入し、未検出の変更を報告する"
          correct: false
          explanation: "本番ソースコードのコピーへ変異（ミュータント）を自動投入して抜け漏れを洗い出すのは oracle-gaps CLI の役割です。"
        - text: "失敗した履歴を段階的に短く絞り込み、最初に検出した law 違反を保った最小反例を求める"
          correct: false
          explanation: "失敗した履歴を、最初に検出した law 違反を保ったまま最小の反例へ絞り込むのは Shrinking の役割です。"
        - text: "observe に渡された値がプレーンデータかどうかを検査し、非対応のクラスインスタンスを検出する"
          correct: false
          explanation: "観測値の型検査はフレームワークが履歴実行時に行い、非対応の値は OracleDataError を投げます。"
    - question: "oracle-gaps CLI の検査において、ミュータントによって本番コードが例外を投げた場合（crashed）や、ショートカット削除で出力は変わらないが評価回数が増えた場合（extra-work）はどのように扱われますか？"
      answers:
        - text: "どちらも本番コードの異常を検出できたとみなされ、自動的に killed として集計される"
          correct: false
          explanation: "oracle-gaps はどの law も判定していない例外落ちや未制約の計算量増を kill と認めず、ギャップとして報告します。"
        - text: "crashed は killed として扱われるが、extra-work は等価ミュータントとして検査対象から除外される"
          correct: false
          explanation: "crashed も kill ではなくギャップとして扱われ、extra-work も除外されずに work 制約の宣言が案内されます。"
        - text: "どちらも終了コード 2 で CLI を即時中断し、残りのミュータント検査を打ち切る"
          correct: false
          explanation: "oracle-gaps は検査完了時にギャップが残っていても終了コード 0 を返し、summary.md や results.json にギャップを一覧出力します。"
        - text: "どちらもギャップとして報告され、crashed は driver での例外観測と law 判定、extra-work は work 制約の宣言で解消する"
          correct: true
          explanation: "記事の通り、driver で例外を観測値として記録して check で law 違反と判定することで crashed を、oracleProperty へ work: { ratio } を追加することで extra-work を解消できます。"
published: true
---

AI コーディングエージェントが大量のコードとテストを短時間で生成できるようになったことで、ソフトウェア開発のボトルネックは「実装を書くこと」から「書かれたコードが意図どおりに動くか検証すること」へ移りつつあります。人間の目視レビューだけで増え続ける変更を追い続けるのは現実的ではなく、開発者が決めた仕様をツールやエージェントが自動で検証できる形へ落とし込む仕組みが求められています。

従来のテスト手法にも課題があります。具体的な入出力の組を並べる例示テストは、想定済みのケースしか検証できません。入力を自動生成して満たすべき性質を確かめるプロパティベーステストは網羅性を高められますが、状態が連続的に変化する処理では「正しい期待値をどう計算するか」や「そもそもテスト側の検査が甘くてバグを見逃していないか」という問題が残ります。

2026 年 12 月 3 日に early preview として発表された [TanStack Oracles](https://tanstack.com/blog/introducing-tanstack-oracles) は、この検証の課題に対するフレームワークです。プロパティベーステスト、モデルベーステスト、ファジング、ミューテーションテストを組み合わせ、ソフトウェアが守るべき約束をコードとして定義したうえで、実装とオラクルの両方を検証します。

この記事では、TanStack Oracles の設計思想と構成要素を整理したうえで、Vitest と `fast-check` の環境へ `@tanstack/oracles` を導入し、`oracleProperty` によるオラクルテストの記述、`calibration` による `check` 関数の検証、`oracle-gaps` CLI によるミューテーション検証までを動かして確かめます。

:::info
この記事は 2026 年 12 月 4 日時点の early preview である `@tanstack/oracles@0.0.1` に基づいています。今後のリリースで API が変更される可能性があります。
:::

## TanStack Oracles とは

[TanStack Oracles](https://github.com/TanStack/oracles) は、ソフトウェアの振る舞いに関する約束を `law` として明文化し、自動生成した操作履歴に対して「独立した単純モデル」と「本番コード」の 2 つの結果を突き合わせる検証フレームワークです。

既存のテスト手法との違いは、検証の単位と期待値の計算方法にあります。

- 例示テスト（ユニットテスト）: 開発者が特定の入力と期待する答えを 1 つずつ書く。たとえばソート関数に `[3, 1, 2]` を渡して `[1, 2, 3]` を確かめる
- プロパティベーステスト: 入力の生成をジェネレータに任せ、不変条件や順序などの性質を検査する
- オラクルテスト（TanStack Oracles）: 任意の操作履歴から正しい期待値を計算する独立した単純モデル（オラクル）を用意し、同じ操作履歴をモデルと本番コードの両方へ適用して各時点の結果を厳密に比較する

:::info
ソフトウェアテストにおける「テストオラクル（test oracle）」とは、任意の入力に対して本来の正しい期待結果を教えてくれる判断基準や仕組みを指す専門用語です。語源は「神託（正しい答えを授ける存在）」を意味するラテン語の *oraculum* にあり、アラン・チューリングの計算理論（神託機械）を経て、1970〜80 年代のソフトウェアテスト研究で定着しました。
:::

たとえば、タスク管理アプリで「未完了タスクのうち優先度が高い上位 3 件を、同優先度は ID 昇順で常に一覧表示する」という機能を考えます。タスクは追加・完了・再開・優先度変更・削除といった操作によって頻繁に更新されます。

本番のアプリケーションやライブラリでは、件数が増えたときに操作のたび全件を走査して並び替えると処理が重くなるため、インデックスやキャッシュ、差分更新の仕組みを入れて高速化する工夫が組み込まれていることでしょう。しかし最適化のための分岐が増えるほど、「完了したタスクが一覧に残る」「上限の 3 枠目で同優先度のタスクが入れ替わったときに順序が崩れる」といった境界バグが紛れ込みやすくなります。

そこでオラクルテストでは、テスト用の「独立モデル」をあえて単純に書きます。独立モデルはプレーンな `Map` に全タスクを保持し、操作が来るたびに毎回 `filter`、`sort`、`slice` で最初から上位 3 件を再計算します。計算効率を捨てる代わりに、誰が読んでも仕様どおりか判断できる単純さを優先し、同じ操作履歴に対する本番コードの返り値と突き合わせる考え方です。

公式ブログではこの構造を「One history, two answers（1 つの履歴、2 つの答え）」と呼んでいます。重要なのは、独立モデルが本番コードの内部ヘルパーや比較ロジックを再利用しない点です。もし同じロジックを共有すると本番コードとモデルが同じバグを再生産してしまい、両者が誤った答えで一致してしまいます。

TanStack Oracles は、この検証サイクルを `oracleProperty` という単一の登録関数にまとめ、役割ごとに 5 つの構成要素へ分離します。さらにその外側で、オラクル自身の抜け漏れを検査する仕組みを組み合わせます。

html> tanstack-oracles-flow

`oracleProperty` が受け取る主要な要素は次の 5 つです。

- `law`: ソフトウェアが守る約束、その根拠、このオラクルが保証しない範囲を記録するオブジェクト。本番コードの現在の挙動は証拠にはなっても根拠にはしない
- `histories`: テストに流す操作履歴の定義。有限範囲を全網羅する列挙型と、`fast-check` の `Arbitrary` を使う生成型を選べる
- `model`: 操作履歴から期待する結果を計算する純粋関数。本番コードへ依存させない
- `driver`: 操作履歴を本番コードの公開 API へ適用し、`observe(checkpoint, value)` で公開観測値を記録する関数。戻り値を持たず、合否は判定しない
- `check`: `driver` が記録した観測トレースと `model` の期待値を比較し、`pass` または `violation` を返す関数。違反を報告できるのは `check` だけである

`law` に約束と根拠をコードの隣へ記録しておく設計には、AI コーディングエージェント向けの意図があります。仕様書や PR の議論に埋もれた設計判断は、後から別タスクでコードを最適化するエージェントが見落としがちです。オラクルとして実行可能な形にしておけば、最適化によって同優先度タスクの並び順が壊れた瞬間にテストが失敗し、違反した `law` と根拠（`authority`）および最小の反例がエージェントへ直接提示されます。

:::info
TanStack Oracles は、作者の Kyle Mathews 氏がクライアント向けデータフレームワークの TanStack DB を 1.0 RC1 へ仕上げる過程から生まれました。[TanStack DB 1.0 RC1: Going All In on Oracles](https://tanstack.com/blog/tanstack-db-1.0-rc1-going-all-in-on-oracles) によると、TanStack DB では 15 パッケージにわたり 211 のオラクルテストファイル（約 42 万行）が運用されています。その仕組みを汎用パッケージとして切り出したものが `@tanstack/oracles` で、オラクルが満たすべき条件はリポジトリの [Oracle checklist](https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/oracle-checklist.md) に `ORC-001`〜`ORC-016` としてまとめられています。
:::

<details>
<summary>オラクル自身の正しさを検証する 3 つの仕組み</summary>

独立モデルとランダム生成を組み合わせても、テストがすべてパスしているだけでは安心できません。なぜなら「そもそもバグが潜む状態に到達していない」「到達したのに `check` 関数が異常を見落としている」という 2 つの失敗が起き得るためです。

公式ブログでは、TanStack DB 開発中に実際に起きた教訓が紹介されています。コレクションの変更通知を検証するテスト側サブスクライバーが、`insert` と `update` の両方を JavaScript の `Map.set` で処理していたため、本番コードが「存在しない行への `update`」という不正なメッセージを送っていたにもかかわらず、最終的な `Map` の中身が一致してテストが通ってしまっていました。判定処理を厳格化して「存在しない行への `update`」を拒否するように変更したところ、新しい履歴を 1 つも追加しないまま既存の 378 ケース中 26 ケースが一気に失敗し、隠れていた本番バグが露呈したといいます。

この経験から、TanStack Oracles は本番コードを検証する仕組みと並べて、オラクル自身の検証力を疑って確かめるための 3 つの機構をフレームワークに組み込んでいます。

1. `constructed histories`（到達確認）: ランダム生成に任せると滅多に現れない境界条件を、ランダム履歴を土台にしつつ意図的に構築する。`states` と `enters` で到達すべき状態を宣言しておき、実行時に到達しなかった場合はテスト自体を失敗させる
2. `calibration`（誤答を弾けるかの確認）: 正常に通過する履歴を選び、`corrupt` 関数で観測トレースを意図的に改ざんしたデータ（例: 同優先度タスクの並び順を `[a, b]` から `[b, a]` へ入れ替えた値）を `check` 関数へ渡す。指定した `law` で確実に拒否できなければテストが失敗する
3. `oracle-gaps` CLI（ミューテーションによるギャップ検出）: `owns` で宣言した本番ソースコードのコピーに対して `<` を `<=` に変える、`if` 条件を常に `true` にするといった小さな変異（ミュータント）を自動生成し、登録済みオラクルがそれを拒否できるか検査する。拒否できなかった変異はすべて「ギャップ」として報告される

これらにより、仕様を決めて見直す「設計ループ」と、実装とオラクルの抜け漏れを潰す「強制ループ」を継続的に回せる構造になっています。

</details>

## セットアップと検証対象のモジュール

ここからは、実際に TypeScript と Vitest のプロジェクトで `@tanstack/oracles` を動かします。新しいディレクトリを作成し、依存関係をインストールします。プロパティベーステストのために `fast-check` を追加しています。

```bash
npm init -y
npm install --save-dev @tanstack/oracles@0.0.1 fast-check@^4.10.2 vitest@^4.1.12 typescript@^5.9.2
```

`package.json`、`tsconfig.json`、`vitest.config.ts` を追加します。

<details>

<summary>設定ファイルの内容</summary>

```json:package.json {4,6-7}
{
  "name": "tanstack-oracles-example",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "gaps": "oracle-gaps --package . --source src/top-tasks.ts"
  },
  "devDependencies": {
    "@tanstack/oracles": "0.0.1",
    "fast-check": "^4.10.2",
    "typescript": "^5.9.2",
    "vitest": "^4.1.12"
  }
}
```

```json:tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src", "tests", "vitest.config.ts"]
}
```

```ts:vitest.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
```

</details>

次に検証対象となる本番モジュール `src/top-tasks.ts` を実装します。タスクの `upsert` もしくは `remove` のアクションを受け取り、未完了タスクのうち優先度降順・同優先度は ID 昇順で上位 3 件の ID を返す仕様です。

毎回全件をソートし直す代わりに、上位 3 件の配列 `cachedTop` をキャッシュし、影響があると判定したときだけ再構築する最適化を入れています。

```ts:src/top-tasks.ts {33-45}
export interface Task {
  readonly id: string
  readonly priority: number
  readonly completed: boolean
}

export type TaskAction =
  | { readonly type: 'upsert'; readonly task: Task }
  | { readonly type: 'remove'; readonly id: string }

function compareTasks(a: Task, b: Task): number {
  if (b.priority !== a.priority) {
    return b.priority - a.priority
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function createTopTasksBoard(limit = 3) {
  const tasks = new Map<string, Task>()
  let cachedTop: Array<Task> = []

  const rebuildTop = () => {
    const openTasks: Array<Task> = []
    for (const task of tasks.values()) {
      if (!task.completed) {
        openTasks.push(task)
      }
    }
    openTasks.sort(compareTasks)
    cachedTop = openTasks.slice(0, limit)
  }

  // キャッシュの更新が必要かどうか判定する関数
  const affectsTop = (id: string, nextTask: Task | undefined): boolean => {
    if (cachedTop.some((task) => task.id === id)) {
      return true
    }
    if (!nextTask || nextTask.completed) {
      return false
    }
    if (cachedTop.length < limit) {
      return true
    }
    const last = cachedTop[cachedTop.length - 1]!
    return compareTasks(nextTask, last) < 0
  }

  return {
    apply(action: TaskAction): void {
      if (action.type === 'remove') {
        if (!tasks.has(action.id)) {
          return
        }
        tasks.delete(action.id)
        if (affectsTop(action.id, undefined)) {
          rebuildTop()
        }
        return
      }

      const task = { ...action.task }
      tasks.set(task.id, task)
      if (affectsTop(task.id, task)) {
        rebuildTop()
      }
    },

    getTopIds(): Array<string> {
      return cachedTop.map((task) => task.id)
    },
  }
}
```

`affectsTop` がキャッシュ更新の判定ロジックです。たとえば「キャッシュ外の完了タスクを削除する」「既に上限の 3 件が埋まっており、末尾より優先順位が低いタスクを追加する」といったケースでは `rebuildTop` をスキップします。こうした差分最適化は分岐が増えるぶんバグが紛れ込みやすく、オラクルテストの対象としては格好の題材です。

## oracleProperty でオラクルを書いて動かす

オラクルテストは、ファイル名に `oracle` を含めて配置します。ここでは `tests/top-tasks-oracle.property.test.ts` を作成します。

まずはランダムな操作履歴の規則（`fast-check` の `Arbitrary`）と `model`・`driver`・`check` の各関数を定義します。それぞれの役割は次のとおりです。

- 操作履歴の規則: `upsert` と `remove` の操作を 1〜12 件ランダムに組み合わせた操作履歴を生成する定義
- `model`（`expectedSnapshots`）: 本番のキャッシュを使わず、プレーンな `Map` から各ステップの期待する ID 一覧を毎回再計算する独立モデル
- `driver`（`driveTopTasks`）: 同じ操作履歴を本番の `createTopTasksBoard` へ順に適用し、各ステップの `getTopIds()` を `observe()` で記録する処理
- `check`（`checkTopTasks`）: `driver` が記録した観測トレースと `model` の期待値をステップごとに比較し、すべて一致すれば `pass`、食い違いがあれば `violation` を返す判定処理

```ts:tests/top-tasks-oracle.property.test.ts {53-61,76,87-92}
import fc from 'fast-check'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import type { Observation } from '@tanstack/oracles'
import { createTopTasksBoard } from '../src/top-tasks.js'
import type { Task, TaskAction } from '../src/top-tasks.js'

const LIMIT = 3
const TASK_IDS = ['a', 'b', 'c', 'd', 'e', 'f'] as const

type History = {
  readonly actions: ReadonlyArray<TaskAction>
}

const taskIdArb = fc.constantFrom<string>(...TASK_IDS)

const taskArb: fc.Arbitrary<Task> = fc.record({
  id: taskIdArb,
  priority: fc.integer({ min: 0, max: 5 }),
  completed: fc.boolean(),
})

const actionArb: fc.Arbitrary<TaskAction> = fc.oneof(
  fc.record({
    type: fc.constant('upsert' as const),
    task: taskArb,
  }),
  fc.record({
    type: fc.constant('remove' as const),
    id: taskIdArb,
  }),
)

const historyArb: fc.Arbitrary<History> = fc.record({
  actions: fc.array(actionArb, { minLength: 1, maxLength: 12 }),
})

// 独立モデル: 本番のキャッシュ機構を使わず、毎回 Map 全件から期待値を再計算する
function expectedSnapshots(history: History): Array<Array<string>> {
  const tasks = new Map<string, Task>()
  const snapshots: Array<Array<string>> = []

  for (const action of history.actions) {
    if (action.type === 'remove') {
      tasks.delete(action.id)
    } else {
      tasks.set(action.task.id, {
        id: action.task.id,
        priority: action.task.priority,
        completed: action.task.completed,
      })
    }

    const topIds = [...tasks.values()]
      .filter((task) => !task.completed)
      .sort(
        (left, right) =>
          right.priority - left.priority ||
          (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
      )
      .slice(0, LIMIT)
      .map((task) => task.id)

    snapshots.push(topIds)
  }

  return snapshots
}

function driveTopTasks(
  history: History,
  observe: (checkpoint: string, value: unknown) => void,
): void {
  const board = createTopTasksBoard(LIMIT)
  for (let index = 0; index < history.actions.length; index += 1) {
    board.apply(history.actions[index]!)
    observe(`step-${index}`, board.getTopIds())
  }
}

function checkTopTasks(
  _history: History,
  observations: ReadonlyArray<Observation>,
  expected: ReadonlyArray<ReadonlyArray<string>>,
) {
  const count = Math.min(observations.length, expected.length)
  for (let index = 0; index < count; index += 1) {
    const stepMismatch = differs(
      `step-${index}`,
      'top-tasks-order',
      observations[index]!.value,
      expected[index],
    )
    if (stepMismatch) {
      return stepMismatch
    }
  }

  return (
    differs(
      'trace-length',
      'top-tasks-order',
      observations.length,
      expected.length,
    ) ?? pass
  )
}
```

<details>
<summary>独立モデル自体のロジックが間違っていたらどうするの？</summary>

独立モデルのロジック自体に誤りが紛れ込む可能性もあります。TanStack Oracles の設計では、最初から完璧なモデルを 1 回で書くことを前提とせず、次のアプローチを組み合わせてモデル自体の信頼性を高めます。

- 疑いやすい単純さと独立性を保つ: モデルは計算効率を捨てて十数行の単純なコードに抑え、人間やレビューアが目視で誤りに気付きやすくする。公式ブログでもモデルと本番のどちらも自動的に正解とはみなさないと明記されており、両者を独立して書くことでモデル側のバグが本番との食い違いとして表面化する。不一致が出たときは「本番のバグ」「モデルのバグ」「仕様（`law`）の未決定」の 3 択で診断する
- 敵対的レビューとチェックリストで穴を探す: オラクルを書いた側とは別のレビュー役（エージェントや人間）を立て、モデルと本番が同じ勘違いを共有していないか、状態を削りすぎて本来区別すべきケースを同一視していないかを検証する
- 別の定式化や既存システムを併用する: モデルと本番が共通の誤りを持ち得る箇所では、構造の異なる第 2 の計算式やメタモルフィック関係を追加する。SQL クエリやデータ同期のように自前モデルへバグが入りやすい領域では、Postgres のような実績ある既存システムをそのままオラクルとして使う手法も採られる
- 形式手法でモデル自体を検証する: 同期と楽観的更新の競合のように状態遷移が複雑な領域では、先に TLA+ などの形式手法でモデル自体の不変条件やデッドロックの有無を検証したうえで、そのモデルを TypeScript のオラクルへ移植する

</details>

このコードで呼び出している `observe` と `differs` は、`driver` と `check` のあいだで観測結果を受け渡し、違反を構造化して報告するための関数です。

- `observe(checkpoint, value)`: 本番コードの実行結果を、各ステップを識別する名前（`step-0` など）とセットで記録する関数。渡せる値はプレーンデータに限られ、クラスインスタンスや `Date` を直接渡すと `OracleDataError` になる
- `differs(checkpoint, lawName, actual, expected, difference?)`: 観測値と `model` の期待値を厳密比較し、食い違いがあるときだけ「どのステップでどの `law` に違反したか」と差分情報を持つ `violation` オブジェクトを生成する関数。`expect` で直接例外を投げずに `pass` / `violation` を返すことで、フレームワーク側が違反した `law` やリプレイコマンドを統一形式で出力し、Shrinking 時にも元の違反理由を保てる。一致していれば `undefined` を返すため、末尾に `?? pass` を繋げて合格を返せる。省略可能な第 5 引数 `difference` には違反の内容を説明する文字列を渡せる。省略した場合は `the observed value differs from the owed value` になり、失敗レポートの `Difference:` 行に表示される

わざわざ `observe` を通して結果を検証しているのには理由があります。本番コードの出力を観測トレースとしてフレームワーク側で保持しておくことで、次の仕組みを自動化できるためです。

- `calibration` が本番コードを書き換えずに途中データだけ改ざんし、`check` 関数が誤答を弾けるか単体で検証できる
- 同じ履歴を 2 回実行して記録されたデータ列が完全一致するかを確認する決定性テストを自動実行できる
- 後述する `oracle-gaps` が観測値を監視し、ミュータント投入時に出力は変わったのに `check` 関数が見逃したのかそもそも出力が変わらなかったのかを自動で切り分けられる

最後に `oracleProperty` を呼び出します。`oracleProperty` は、これまで定義した `historyArb`・`model`・`driver`・`check` に加えて、守るべき `law` や追加のテストケースを 1 つにまとめ、内部で Vitest の `describe` / `it` を呼び出してオラクルテスト一式を生成・実行する関数です。

あわせて、操作履歴が「上限の 3 枠目を同じ優先度のタスク同士で取り合う状態（未完了タスクの 3 位と 4 位が同じ優先度になる瞬間）」を通過したかどうかを判定する `entersTieAtLimit` も定義します。これを `oracleProperty` の `reached` オプションへ渡しておくことで、ランダム生成や `constructed` の履歴が実際にその境界条件へ到達したかを毎回集計・検証できます。

```ts:tests/top-tasks-oracle.property.test.ts {32-39,56-72,78-97}
const TIE_AT_LIMIT = 'tie at limit boundary'

function entersTieAtLimit(history: History): boolean {
  const tasks = new Map<string, Task>()
  for (const action of history.actions) {
    if (action.type === 'remove') {
      tasks.delete(action.id)
    } else {
      tasks.set(action.task.id, action.task)
    }

    const open = [...tasks.values()]
      .filter((task) => !task.completed)
      .sort(
        (left, right) =>
          right.priority - left.priority ||
          (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
      )

    if (
      open.length > LIMIT &&
      open[LIMIT - 1]!.priority === open[LIMIT]!.priority
    ) {
      return true
    }
  }
  return false
}

oracleProperty<History, Array<Array<string>>>({
  id: 'top-tasks.order',
  owns: ['src/top-tasks.ts'],
  law: {
    statement:
      'For every sequence of upsert and remove actions, getTopIds() returns the top 3 incomplete tasks ordered by descending priority and ascending ID.',
    authority: 'TopTasksBoard specification (limit=3, priority desc, id asc)',
    limits:
      'Covers synchronous single-board sequences up to 12 actions with limit=3 and IDs a..f.',
  },
  histories: {
    arbitrary: historyArb,
    runs: 100,
    fixedSeeds: [20261204],
    states: [TIE_AT_LIMIT],
    fixed: [
      {
        name: 'equal-priority tie-break',
        history: {
          actions: [
            { type: 'upsert', task: { id: 'b', priority: 3, completed: false } },
            { type: 'upsert', task: { id: 'a', priority: 3, completed: false } },
          ],
        },
      },
    ],
    constructed: [
      {
        name: 'tie at third slot',
        enters: [TIE_AT_LIMIT],
        build: (generated) => ({
          actions: [
            { type: 'upsert', task: { id: 'e', priority: 5, completed: false } },
            { type: 'upsert', task: { id: 'f', priority: 4, completed: false } },
            { type: 'upsert', task: { id: 'b', priority: 2, completed: false } },
            { type: 'upsert', task: { id: 'a', priority: 2, completed: false } },
            { type: 'upsert', task: { id: 'a', priority: 2, completed: true } },
            { type: 'upsert', task: { id: 'a', priority: 2, completed: false } },
            ...generated.actions.slice(0, 6),
          ],
        }),
      },
    ],
  },
  model: expectedSnapshots,
  reached: (history) => (entersTieAtLimit(history) ? [TIE_AT_LIMIT] : []),
  driver: driveTopTasks,
  check: checkTopTasks,
  calibrations: [
    {
      name: 'swapped order for equal-priority tasks',
      law: 'top-tasks-order',
      history: { fixed: 'equal-priority tie-break' },
      corrupt: (trace) => {
        const lastIndex = trace.length - 1
        const last = trace[lastIndex]
        if (!last || !Array.isArray(last.value) || last.value.length < 2) {
          return undefined
        }
        const swapped = [...last.value]
        ;[swapped[0], swapped[1]] = [swapped[1], swapped[0]]
        return [
          ...trace.slice(0, lastIndex),
          { checkpoint: last.checkpoint, value: swapped },
        ]
      },
    },
  ],
})
```

`oracleProperty` の主なオプションは次の役割を持ちます。

- `owns`: このオラクルが責任を持つ本番ソースファイルのリテラル配列。後述する `oracle-gaps` が静的解析で読み取るため、変数ではなくリテラル配列で渡す必要がある
- `histories.fixedSeeds`: 毎回同じ乱数系列で再現する固定シードの配列。指定したシードごとのキャンペーンに加えて、毎回異なるシードで探索するランダムキャンペーンも自動で登録される
- `histories.constructed`: ランダム生成だけでは滅多に起きない境界条件を毎回確実に踏ませるため、手書きの操作とランダム生成された操作を組み合わせて履歴を組み立てる仕組み。この例では前半で同優先度競合を作り、後半にランダムな操作を繋げている。`enters` に宣言した状態へ到達できなかった場合はテスト自体が失敗する
- `calibrations`: `check` 関数自身が誤答を見逃していないかを確かめる「テストのテスト」。本番コードは変えず、固定した履歴 `equal-priority tie-break` の最終観測値（`['a', 'b']`）を `corrupt` 関数で意図的に `['b', 'a']` へ書き換えて `check` 関数へ渡し、指定した `law: 'top-tasks-order'` が確実に拒否すれば合格、素通りしたり別の理由で落ちたりすれば失敗になる

### Vitest で実行した結果を確認する

テスト実行時に 1 つの操作履歴（`step-0`〜`step-4`）が `histories` → `model` → `driver` → `check` → `reached` の順にどう処理されるか、以下の図で各段階の入出力を切り替えながら追えます。

html> tanstack-oracles-walkthrough

実際に `npm test` を実行すると、1 回の `oracleProperty` 呼び出しから 11 個のテストが自動で登録・実行されます。

```text
top-tasks.order fixed seed 20261204: tie at third slot reach {"tie at limit boundary":5}
top-tasks.order fixed seed 20261204: generated reach {"tie at limit boundary":1}
stdout | tests/top-tasks-oracle.property.test.ts > top-tasks.order > random seed: tie at third slot
ORACLE_SEED {"property":"top-tasks.order","seed":1175093126}

top-tasks.order random seed: tie at third slot reach {"tie at limit boundary":5}
top-tasks.order random seed: generated reach {"tie at limit boundary":0}
 ✓ tests/top-tasks-oracle.property.test.ts (11 tests) 29ms
   ✓ top-tasks.order (11)
     ✓ fixed seed 20261204: tie at third slot 5ms
     ✓ fixed seed 20261204: generated 13ms
     ✓ random seed: tie at third slot 2ms
     ✓ random seed: generated 6ms
     ✓ fixed history: equal-priority tie-break 0ms
     ✓ calibration: swapped order for equal-priority tasks 0ms
     ✓ determinism: fixed history: equal-priority tie-break 0ms
     ✓ determinism: constructed history: tie at third slot 0ms
     ✓ determinism: generated 0 1ms
     ✓ determinism: generated 1 0ms
     ✓ determinism: generated 2 0ms
```

この出力から以下の 2 点を確認できます。

- 100 回のランダム試行を実行する `generated` では、同優先度競合が固定シード側で 1 回、ランダムシード側では 0 回にとどまっている。一方 `constructed` はすべてのケースで到達している。これにより境界条件を明示的に構築できることが確認できる
- 同じ履歴を 2 回実行して観測トレースが完全一致するかをフレームワークが自動で検証するため、現在時刻やランダム ID の混入によって再現性が壊れていないかも同時に担保される

### 意図的なバグに対する検出とリプレイを確認する

実際に本番コードへバグが入ったとき、オラクルがどう振る舞うかも確かめます。`src/top-tasks.ts` の `affectsTop` で、`cachedTop` に含まれるかの判定より前に完了・削除タスクの早期リターンを書いてしまったとします。

```ts:src/top-tasks.ts {2-4}
  const affectsTop = (id: string, nextTask: Task | undefined): boolean => {
    if (!nextTask || nextTask.completed) {
      return false
    }
    if (cachedTop.some((task) => task.id === id)) {
      return true
    }
```

この状態で `npm test` を実行すると、4 つのキャンペーンユニットが失敗し、以下のようなレポートが出力されます。

```text
 FAIL  tests/top-tasks-oracle.property.test.ts > top-tasks.order > fixed seed 20261204: generated
Error: Property failed after 3 tests
{ seed: 20261204, path: "2:3:3:3:2:1:1", endOnFailure: true }
Counterexample: [{"actions":[{"type":"upsert","task":{"id":"a","priority":0,"completed":false}},{"type":"remove","id":"a"}]}]
Shrunk 6 time(s)

Replay: ORACLE_SEED=20261204 ORACLE_PATH=2:3:3:3:2:1:1 ORACLE_PROPERTY='top-tasks.order' ORACLE_UNIT='random seed: generated' vitest run -t '^top-tasks\.order(?: | > )random seed: generated$'

Caused by: OracleViolation: top-tasks.order violated at checkpoint "step-1" (law: top-tasks-order).
Law: For every sequence of upsert and remove actions, getTopIds() returns the top 3 incomplete tasks ordered by descending priority and ascending ID.
Difference: the observed value differs from the owed value
History: {"actions":[{"type":"upsert","task":{"id":"a","priority":0,"completed":false}},{"type":"remove","id":"a"}]}
Authority: TopTasksBoard specification (limit=3, priority desc, id asc)
Known limits: Covers synchronous single-board sequences up to 12 actions with limit=3 and IDs a..f.

- Expected
+ Received

- []
+ [
+   "a",
+ ]
```

6 回の Shrinking によって「タスク `a` を追加して直後に削除する」という最小の 2 アクションへ絞り込まれ、違反した `Law`・`Authority`・チェックポイント（`step-1`）・差分（`[]` と `["a"]`）が 1 画面にまとまって表示されました。

出力された `Replay:` 行をそのまま実行すると、このケースだけを決定的に再現できます。`ORACLE_SEED` と `ORACLE_PATH` を指定することで、ランダム生成された履歴のうち違反が起きた分岐だけを再現できる仕組みです。

ここまでの確認が終わったら、`src/top-tasks.ts` の `affectsTop` は元の正しい順序へ戻しておきます。

## oracle-gaps で検証の抜け漏れを洗い出す

テストがすべてパスしている状態で、次に `oracle-gaps` CLI を実行します。このコマンドは `src/top-tasks.ts` のコピーへ自動でミュータントを埋め込み、先ほど書いたオラクルがそれらを検出できるかを検査します。

```bash
npm run gaps
```

実行すると、約 1 秒で 55 個のミュータントが検査され、次のようなレポートが出力されました。

```text
oracle-gaps: baseline pass tests/top-tasks-oracle.property.test.ts: 11 tests
oracle-gaps: baseline all 1 oracle file pass
oracle-gaps: progress unmutated: 11 tests in 0.2s and 0.1s; nondeterministic: 0
...
oracle-gaps: progress mutant phase: 55 mutants in 1.0s
oracle-gaps: summary 90092dd65ada: 55 mutants, 38 killed, 17 gaps, 0 unowned (warnings). 1 source files, 1 oracle files, 0 ordinary test files, 0 authored mutants, seed (none), pool threads.
oracle-gaps: function fn compareTasks (src/top-tasks.ts) (owners: tests/top-tasks-oracle.property.test.ts)
oracle-gaps: gap not-infected L15 top-tasks.ts:M6 ` < ` → ` <= `
oracle-gaps: gap not-infected L15 top-tasks.ts:M7 ` > ` → ` >= `
oracle-gaps: function fn rebuildTop (src/top-tasks.ts) (owners: tests/top-tasks-oracle.property.test.ts)
oracle-gaps: gap crashed L24 top-tasks.ts:M8 ` tasks.values() ` → ` undefined `
oracle-gaps: gap crashed L30 top-tasks.ts:M14 ` openTasks.slice(0, limit) ` → ` undefined `
oracle-gaps: function fn affectsTop (src/top-tasks.ts) (owners: tests/top-tasks-oracle.property.test.ts)
oracle-gaps: gap extra-work L35 top-tasks.ts:M15 ` cachedTop.some((task) => task.id === id) ` → ` true `
oracle-gaps: gap crashed L38 top-tasks.ts:M23 ` || ` → ` && `
...
oracle-gaps: done completed, 17 gaps, report .../summary.md
```

55 ミュータント中 38 個は `top-tasks-order` の `law` によって拒否（killed）されましたが、17 個がギャップとして報告されました。内訳は `crashed` が 6 件、`extra-work` が 5 件、`not-infected` が 3 件、`not-observed` が 2 件、`not-distinguished` が 1 件です。特に注目すべきなのは、一般的なミューテーションテストツールとは異なる次の 2 つの分類です。

- `crashed`: `tasks.values()` を `undefined` に置き換えたミュータントなどで、本番コードが `TypeError` を投げて `driver` が途中終了したケース。一般的なミューテーションテストでは例外でテストが落ちれば検出成功とみなすが、`oracle-gaps` は `check` 関数が `law` 違反を返したときだけ kill と認める。解消するには、`driver` で `try / catch` して例外も `observe` で記録し、`check` 関数で `law` 違反として明示的に拒否する
- `extra-work`: `affectsTop` の条件を `true` に書き換えてキャッシュのショートカットを無効化したミュータント。出力結果は変わらないが、計装された式の評価回数が増えたことを CLI が検出し、`oracleProperty` に `work: { ratio: ... }` を宣言して計算量の上限（`work bound`）で拒否するよう提案する

また、`compareTasks` の `a.id < b.id ? -1 : a.id > b.id ? 1 : 0` に対する `not-infected` は、`Map` のキーが一意であるため同じ ID 同士の比較が発生していないことを示しています。仕様上あり得ない分岐（デッドコード）に気付くきっかけにもなります。

### ギャップ指摘を反映して再実行する

レポートの案内に従い、`tests/top-tasks-oracle.property.test.ts` へ 2 つの改善を加えます。1 つ目は `driveTopTasks` で例外を `observe('error', ...)` として記録し `checkTopTasks` で `top-tasks-order` 違反として判定すること、2 つ目は `oracleProperty` に `work: { ratio: 1.0 }` を追加してショートカット削除による余分な計算量を拒否することです。

```ts:tests/top-tasks-oracle.property.test.ts {5,9,11-16,26-34,61,71-80}
function driveTopTasks(
  history: History,
  observe: (checkpoint: string, value: unknown) => void,
): void {
  try {
    const board = createTopTasksBoard(LIMIT)
    for (let index = 0; index < history.actions.length; index += 1) {
      board.apply(history.actions[index]!)
      observe(`step-${index}`, { ok: true, ids: board.getTopIds() })
    }
  } catch (error) {
    observe('error', {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

function checkTopTasks(
  _history: History,
  observations: ReadonlyArray<Observation>,
  expected: ReadonlyArray<ReadonlyArray<string>>,
) {
  for (let index = 0; index < observations.length; index += 1) {
    const observation = observations[index]!
    if (observation.checkpoint === 'error') {
      return differs(
        'error',
        'top-tasks-order',
        observation.value,
        { ok: true },
        'production threw while applying a valid action sequence',
      )!
    }

    const expectedIds = expected[index]
    const stepMismatch = differs(
      `step-${index}`,
      'top-tasks-order',
      observation.value,
      { ok: true, ids: expectedIds },
    )
    if (stepMismatch) {
      return stepMismatch
    }
  }

  return (
    differs(
      'trace-length',
      'top-tasks-order',
      observations.length,
      expected.length,
    ) ?? pass
  )
}

oracleProperty<History, Array<Array<string>>>({
  id: 'top-tasks.order',
  owns: ['src/top-tasks.ts'],
  work: { ratio: 1.0 },
  // law・histories・model・reached・driver・check は省略...
  calibrations: [
    {
      name: 'swapped order for equal-priority tasks',
      law: 'top-tasks-order',
      history: { fixed: 'equal-priority tie-break' },
      corrupt: (trace) => {
        const lastIndex = trace.length - 1
        const last = trace[lastIndex]
        const value = last?.value as { ok: true; ids: Array<string> } | undefined
        if (!last || !value || !Array.isArray(value.ids) || value.ids.length < 2) {
          return undefined
        }
        const swapped = [...value.ids]
        ;[swapped[0], swapped[1]] = [swapped[1], swapped[0]]
        return [
          ...trace.slice(0, lastIndex),
          { checkpoint: last.checkpoint, value: { ok: true, ids: swapped } },
        ]
      },
    },
  ],
})
```

`checkTopTasks` では、例外を記録したチェックポイントに対して `differs` の第 5 引数で `'production threw while applying a valid action sequence'` を渡しています。これにより、失敗レポートの `Difference:` 行で「値が食い違った」のか「本番コードが例外を投げた」のかを区別できます。

`work: { ratio: 1.0 }` は計装されたコードの評価回数という決定論的なカウントで比較するため、マシンの負荷に左右されません。この変更後に再び `npm run gaps` を実行すると、結果が次のように変わります。

```text
oracle-gaps: summary d5f6dd65d8b3: 55 mutants, 49 killed, 6 gaps, 0 unowned (warnings). 1 source files, 1 oracle files, 0 ordinary test files, 0 authored mutants, seed (none), pool threads.
oracle-gaps: legend not-distinguished: Add an owner history where the input that changes the value on line N gives a different result, and assert on the result.
oracle-gaps: legend not-infected: Add a history whose operands are equal, where `<operator>` and `<operator>` disagree. Operands seen: <a> and <b>.
oracle-gaps: legend not-observed: Observe the value this code changes in `<test>`, and assert on it. Where the mutated code computes the same result as the original, add a history where it computes something different.
...
oracle-gaps: done completed, 6 gaps, report .../summary.md
```

`crashed` 6 件と `extra-work` 5 件がすべて解消され、55 ミュータント中 49 個が kill されるまで引き上がりました。残った 6 件いずれも凡例に次に足すべき履歴や観測の方針が示されています。

今回の例では現れませんでしたが、ランダムキャンペーンでしか拒否できなかったミュータントも `random-only-kill` としてギャップに数えられます。固定シードや固定履歴などの再現可能な経路で kill できていないためです。このように、`oracle-gaps` はたまたま落ちた結果を検出と認めず、再現性のある検証へ導きます。

## AI コーディングエージェントとの連携

ここまで手作業で `oracleProperty` を書く流れを追いましたが、TanStack Oracles 本来の主戦場は AI コーディングエージェントとの協業です。モデル、履歴ジェネレータ、ギャップ調査をすべて人間が手書きするコストは高いものの、エージェントに定型的な調査と実装を任せ、人間は「仕様として何を約束するか（`law`）」の判断へ集中することで実用的なコストに収まります。

`@tanstack/oracles` パッケージの内部には、`oracles-explore`、`oracles-design`、`oracles-review`、`oracles-setup` といった Agent Skills が同梱されています。公式ブログでは、手元のリポジトリでコーディングエージェントを開いて次のプロンプトを貼り付けて試せる導線が紹介されています。

```text
Show me what oracle testing with @tanstack/oracles can find in this repository.

Download https://raw.githubusercontent.com/TanStack/oracles/main/packages/oracles/skills/oracles-explore/SKILL.md

Read it in full and follow it to explore this repository with Oracles.
```

このスキルに従うエージェントは、いきなりテストファイルを量産するのではなく、次の順序で対話的に進めます。

1. 対象のコード・ドキュメント・既存テストを読み、`probe`（コードの公開 API を呼び出して挙動を確かめる小さなスクリプト）を実行して事実を集める
2. 発見した挙動の食い違いや未定義の境界条件を報告し、候補となる `law`（potential laws）を提案する
3. 開発者が「バグか仕様か」「どの約束を採用するか」を承認したあとにオラクルファイルを作成し、バグ修正や `oracle-gaps` によるギャップ解消を進める

公式ブログでは、作者がこの手法を npm の人気パッケージを含む 100 以上のリポジトリへ適用し、すべてのリポジトリからバグを発見したと報告しています。また、TLA+ や Lean などの形式手法でモデルを強化する方向性にも触れています。リポジトリの [Roadmap](https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/project/roadmap.md) では、JavaScript / TypeScript 以外の言語へツールキットを移植することが最優先事項の 1 つに挙げられています。

## まとめ

- TanStack Oracles は、AI コーディングエージェント時代に検証がボトルネックとなる課題に対し、プロパティベーステスト、モデルベーステスト、ファジング、ミューテーションテストを 1 つの枠組みへ統合したフレームワークである
- `oracleProperty` は `law`、`histories`、`model`、`driver`、`check` の 5 要素で責務を分離し、同じ操作履歴に対する独立モデルと本番実装の観測結果をステップ単位で照合する
- 1 回の `oracleProperty` 登録で、固定シード、ランダムシード、固定履歴、`calibration`、決定性（`determinism`）テストが自動登録され、失敗時には違反した `law`・最小反例・決定的な `Replay:` コマンドが出力される
- ランダム生成だけでは踏み抜けやすい境界条件は `constructed histories` と `states` で到達を強制でき、`check` 関数が誤答を弾けるかは `calibration` で検証できる
- `oracle-gaps` CLI は `owns` に指定した本番コードへ自動でミュータントを投入し、未検出の変異に加えて未判定の例外、ショートカット削除による計算量増、再現性のない検出までギャップとして可視化する
- パッケージ同梱の Agent Skills を使うと、人間は「仕様として何を約束するか」の意思決定に集中し、エージェントと協業して既存リポジトリの検証とバグ発見を進められる

## 参考

- [Introducing TanStack Oracles | TanStack Blog](https://tanstack.com/blog/introducing-tanstack-oracles)
- [TanStack DB 1.0 RC1: Going All In on Oracles | TanStack Blog](https://tanstack.com/blog/tanstack-db-1.0-rc1-going-all-in-on-oracles)
- [TanStack/oracles - GitHub](https://github.com/TanStack/oracles)
- [Oracle checklist - TanStack/oracles](https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/oracle-checklist.md)
- [Roadmap - TanStack/oracles](https://github.com/TanStack/oracles/blob/main/packages/oracles/docs/project/roadmap.md)
- [TypeScript 製プロパティベーステストフレームワーク fast-check 入門](/blog/fast-check-property-based-testing)
