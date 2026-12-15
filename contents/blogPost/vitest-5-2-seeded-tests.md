---
id: QAe78CGZ27AA-Dp4mzF1N
title: "Vitest 5.2 の Seeded Tests で乱数を使ったテストを再現する"
slug: "vitest-5-2-seeded-tests"
about: "ランダムな入力や乱数を使う処理のテストは、失敗しても同じ条件を再現しづらい課題があります。Vitest 5.2 ではテストの乱数源をシードで統一管理する実験的機能 Seeded Tests が導入されました。この記事では Vitest 5.2 の Seeded Tests の仕組みと、乱数を使ったテストを再現する方法を解説します。"
createdAt: "2026-12-14T23:54+09:00"
updatedAt: "2026-12-14T23:54+09:00"
tags: ["Vitest", "テスト"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/3ra0YZOKMcysBt6q7QLUVl/b8efccc994b591a45680a0726ffa424b/katsu-curry_24171-768x630.png"
  title: "カツカレーのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "`repeats` を付けたテストが失敗した際の自動リプレイで失敗が再現せず、`Reproduced` 行に `the failed run and the replay read the same random values` と表示された場合、優先的に疑うべき原因はどれですか？"
      answers:
        - text: "モジュール変数やキャッシュなどの状態漏れ、実時刻、I/O といったシード以外の要因"
          correct: true
          explanation: "記事で実機確認した通り、失敗回とリプレイで同じ乱数値を読んでいるにもかかわらず結果が変わった場合、乱数ではなくシード外の状態漏れや実時刻・I/O が原因の候補になります。"
        - text: "非同期処理の順序競合により、1 回目のリプレイと 2 回目のリプレイで別の乱数メソッドが呼ばれたこと"
          correct: false
          explanation: "乱数呼び出し自体が食い違った場合は `made other random calls` や `differ at random call ...` と行・列番号付きで報告されます。"
        - text: "テストオプションに `shrink: true` を設定していないため、シードが正しく記録されなかったこと"
          correct: false
          explanation: "自動リプレイによる再現確認は `shrink` の有効・無効にかかわらず `repeats` や `seeds` のテストで行われます。"
        - text: "`--seed` に数値ではなくコミットハッシュなどの文字列を渡したこと"
          correct: false
          explanation: "Vitest 5.2 の `seed` オプションは任意の文字列を受け取る仕様であり、文字列シードが非再現の原因になるわけではありません。"
    - question: "`expect.sometimes(condition, label)` を `repeats` 付きのテストで使う目的として正しいものはどれですか？"
      answers:
        - text: "すべての反復で `condition` が `true` であることを検証し、1 回でも `false` なら失敗させる"
          correct: false
          explanation: "1 回でも `false` で失敗させるのは通常の `expect(condition).toBe(true)` です。`expect.sometimes()` は `false` になっても即座には失敗しません。"
        - text: "条件が `true` になった反復だけを抽出し、自動的に `examples` へ書き戻す"
          correct: false
          explanation: "`examples` への自動書き戻し機能はありません。`expect.sometimes()` は特定の分岐へ到達したかどうかを検証するアサーションです。"
        - text: "全反復を通じて一度も `condition` が `true` に到達しなかった場合に `NeverReachedError` で失敗させ、未到達のままテストがパスする見落としを防ぐ"
          correct: true
          explanation: "記事の通り、めったに起きない障害分岐などが一度も発生しないまま全反復がパスしてしまう事態を防ぐために `NeverReachedError` を投げます。"
        - text: "`--replay-seed` による単体リプレイ時にも必ず分岐到達を強制し、到達しなければ再実行を繰り返す"
          correct: false
          explanation: "記事で説明している通り、`repeats` が付いていないテストや `--replay-seed` による単体リプレイでは未到達チェックは行われません。"
published: true
---
!> この記事で紹介する Seeded Tests 関連機能は、2026 年 12 月 14 日時点でプレリリース版である Vitest 5.2（`v5.2.0-beta.2`、2026 年 12 月 10 日公開）に導入された実験的（Experimental）な機能です。安定版 5.2.0 のリリースまでに仕様やオプション名が変更される可能性があります。

普段のユニットテストでは、あらかじめ考えた固定の入力値と期待出力を並べて検証します。一方で、境界値の組み合わせが多いロジックや、配列の要素数・順序に依存する処理では、人間が思いついた代表例だけではエッジケースを見落としがちです。そこで、ランダムな入力を自動生成して検証すれば、人間が想定しきれない組み合わせまで試してエッジケースのバグを見つけやすくなります。しかし、`Math.random()` などをそのまま使うと、CI でたまたま失敗したときに同じ入力を再現できず原因調査が難しくなります。

Vitest 5.2 で実験的に導入された [Seeded Tests](https://main.vitest.dev/guide/seeded-tests/) は、テスト実行全体を 1 つのシード値（`seed`）で統一管理し、ランダム入力の生成、複数シードでの反復検証、失敗シードの単体再現、入力の最小化（Shrinking）、回帰テストへの固定までをテストランナー側で一貫して扱える仕組みです。

この記事では、Vitest 5.2 の Seeded Tests の仕組みを紹介します。

## 乱数を使ったテストの課題

ランダムな入力を使うテストを自前で書くと、次の 2 つの問題に突き当たります。

- 失敗時の入力が消える: テストが `Math.random()` や独自に初期化した疑似乱数生成器を呼んでいると、失敗した瞬間のシードを自分でログ出力していない限り同じケースを再実行できない
- テスト構成が変わると乱数列がズレる: ファイル全体やプロセス全体で 1 つの乱数生成器を共有していると、別のテストを追加したり `-t` で絞り込んだりした瞬間に乱数の消費回数が変わり、同じシードでも再現しなくなる

Vitest 5.2 ではこれらの問題を解決するため、テストコンテキストからシードに基づくランダム値を直接生成できる [`context.random`](https://main.vitest.dev/api/random) と、実行全体の乱数源を 1 つにまとめる [`seed`](https://main.vitest.dev/config/seed) オプションが追加されました。

以下の例ではテスト関数の引数から `random` を受け取ることで、外部の乱数ライブラリを用意せずに UUID や整数、真偽値などのランダム値を生成しています。

```ts
import { expect, test } from 'vitest'

test('JSON の変換とパースで元のオブジェクトに戻る', ({ random }) => {
  const user = {
    id: random.uuid(),
    age: random.int(0, 120),
    active: random.bool(),
  }
  expect(JSON.parse(JSON.stringify(user))).toEqual(user)
})
```

このテストは実行するたびに異なる値を生成し、失敗したときはレポートに出力されるシード値を使って同じ値を再現できます。`seed` オプションは数値に限らず任意の文字列（たとえば Git のコミットハッシュ）を受け取り、1 つの実行シードから次の 4 つの乱数源をまとめて制御します。

- テストコード内で生成するランダム値（`context.random`）
- テスト対象コード内の `Math.random()` や `crypto` 関数（`fakeRandom` / `vi.useFakeRandom()`）
- フェイクタイマーの開始日時（`fakeTimers` の `now` 範囲指定）
- シャッフル実行時のファイル・テスト順序（`sequence.shuffle`）

:::note
従来の Vitest にも、`sequence.shuffle` でシャッフルしたテストの実行順を再現するための数値シードとして `sequence.seed` オプションがありました。Vitest 5.2 でテスト内の乱数やフェイクタイマーまで 1 つのシードで統合制御されるようになり、トップレベルの `seed` へ昇格したことで `sequence.seed` は非推奨になりました。
:::

## 固定入力のテストが見逃す境界バグの例

Seeded Tests の役割を具体化するため、ペイロードのサイズ配列を受け取り、合計が上限 `maxBatchSize` 以内になるようにバッチへ分割する関数 `batchPayloads` を考えます。

```ts:src/batch.ts {7}
export function batchPayloads(sizes: number[], maxBatchSize: number): number[][] {
  const batches: number[][] = []
  let current: number[] = []
  let currentSize = 0

  for (const size of sizes) {
    if (currentSize + size > maxBatchSize) {
      batches.push(current)
      current = []
      currentSize = 0
    }
    current.push(size)
    currentSize += size
  }

  if (current.length > 0) {
    batches.push(current)
  }

  return batches
}
```

この関数には 7 行目にバグがあります。`current` が空のまま上限 `maxBatchSize` を超える要素が先頭に来ると、`currentSize + size > maxBatchSize` が真になり、空配列 `[]` を `batches` へ追加してしまいます。

固定の入力例を並べるテストでは「先頭要素が上限を超える」という特定の並び順をあらかじめ思いつかない限り、このバグを見落としがちです。実際次のテストはすべてパスしてしまいます。

```ts:src/batch.test.ts
import { expect, test } from 'vitest'
import { batchPayloads } from './batch.js'

test('サイズ上限に応じてペイロードをバッチへ分割する', () => {
  expect(batchPayloads([30, 40, 50], 100)).toEqual([[30, 40], [50]])
  expect(batchPayloads([30, 120], 100)).toEqual([[30], [120]])
  expect(batchPayloads([], 100)).toEqual([])
})
```

2 つ目のアサーション `[30, 120]` のように上限を超える値自体をテストに含めていても、条件を満たす位置に現れなければ不具合は顕在化しません。

## `context.random` と `repeats` で複数シードを検証する

Vitest 5.2 の Seeded Tests を試すには、プレリリース版をインストールします（2026 年 12 月 14 日時点の最新は `5.2.0-beta.2`）。

```bash
npm install --save-dev vitest@5.2.0-beta.2
```

先ほどの `src/batch.test.ts` に、テスト関数の引数であるテストコンテキストから [`random`](https://main.vitest.dev/api/random) を受け取り、`repeats` オプションで反復回数を指定するテストを追加します。

```ts:src/batch.test.ts
import { expect, test } from 'vitest'
import { batchPayloads } from './batch.js'

test('すべてのバッチが空にならず順序を保つ', { repeats: 99 }, ({ random }) => {
  const sizes = random.many('sizes', () => random.int(1, 150))
  const batches = batchPayloads(sizes, 100)

  expect(batches.flat()).toEqual(sizes)
  expect(batches.every(batch => batch.length > 0)).toBe(true)
})
```

`repeats: 99` は初回実行に加えて 99 回再実行するため、合計 100 回テストが走ります。`random.many('sizes', () => random.int(1, 150))` は、`1` 以上 `150` 以下の整数からなる可変長配列を生成します（第 1 引数の `'sizes'` は後述する Shrinking や `examples` で使われるラベルです）。

このテストを特別なフラグを付けずに普段どおり実行すると、Vitest は毎回新しい実行シードを自動生成して 100 通りのシードで検証し、次のような失敗レポートを出力します。

```text
 FAIL  src/batch.test.ts > すべてのバッチが空にならず順序を保つ
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/batch.test.ts:15:52
     13|
     14|   expect(batches.flat()).toEqual(sizes)
     15|   expect(batches.every(batch => batch.length > 0)).toBe(true)
       |                                                    ^
     16| })
     17|

     Failed  28 of 100 runs
     Replay  vitest run src/batch.test.ts -t '^すべてのバッチが空にならず順序を保つ$' --seed 122722062159589 --replay-seed c50fdd93e74f6759

 Test Files  1 failed (1)
      Tests  1 failed | 1 passed (2)
       Seed  122722062159589
```

出力には、デバッグのための 3 つの情報が並んでいます。

- `Failed`: 100 回のうち同じ行で失敗した回数（`28 of 100 runs`）。同じ行で失敗したシードは 1 ブロックにまとめられる
- `Replay`: 失敗したシードのうち 1 件だけを再現するためのコピー用コマンド
- `Seed`: テスト実行全体の実行シード（`122722062159589`）。次回 `--seed 122722062159589` を渡せば同じ値で再現できる

### `context.random` の主なメソッドと境界値バイアス

`context.random` には、数値・配列・文字列などを生成するメソッドが揃っています。

- `int(min, max, options?)` / `float(min?, max?, options?)`: 範囲内の整数 `[min, max]` や浮動小数点数 `[min, max)` を返す
- `bool(probability?)`: 指定した確率（デフォルト `0.5`）で `true` を返す
- `pick(items)` / `weighted(entries)`: 配列から 1 要素を等確率または重み付きで選ぶ
- `shuffle(items)` / `sample(items, count)` / `subset(items)`: 元の配列を変更せずシャッフル・重複なし抽出・順序維持の部分集合を返す
- `string(length, alphabet?)` / `bytes(length)` / `uuid()`: 文字列（デフォルトは印字可能 ASCII 95 文字）、`Uint8Array`、UUID v4 を返す
- `many(label, fn, options?)` / `span(label, fn)` / `fork(label)`: Shrinking の構造境界や独立した乱数ストリームを定義する

`int` と `float` はデフォルトで一様分布ですが、`{ edgeCases: true }` を渡すと 16 回に 1 回ほどの割合で境界値（`int` なら `min`・`max`・`0`・`1`・`-1`、`float` なら `min`・`0`・`max` 未満の最大浮動小数点数）を優先的に返します。大きな数値範囲で `0` や上限値付近のバグを狙いたいときに有効です。

## 失敗シードの再現・Shrinking・回帰テストへの固定

ランダムな入力で失敗を見つけたあとの作業は以下の 3 つです。

- 失敗シードの再現
- Shrinking
- 回帰テストへの固定

### `--replay-seed` で失敗した 1 件だけを再現する

先ほどの失敗レポートに出た `Replay` 行をそのまま実行します。

```bash
npx vitest run src/batch.test.ts -t '^すべてのバッチが空にならず順序を保つ$' \
  --seed 122722062159589 --replay-seed c50fdd93e74f6759
```

`--seed` がファイル外や `beforeAll` など実行全体の乱数源を揃え、`--replay-seed` が対象テストの 16 桁の 16 進数のシードを直接指定して 1 回だけ実行します。`repeats: 99` が付いていても他の 99 回は走らないため、`console.log` やデバッガのブレークポイントを置いて 1 ケースの挙動だけを追うことができます。

### `--shrink` で失敗入力を最小化する

ランダムに生成された失敗入力には、バグの原因と無関係な要素が多く混ざっています。リプレイコマンドの末尾に `--shrink` を足すと、Vitest が乱数値を減らしたり `0` 方向へ小さくしたりしながらテストを自動再実行し、同じ行で同じ種類のエラーを起こす最小の入力を探します。

```bash
npx vitest run src/batch.test.ts -t '^すべてのバッチが空にならず順序を保つ$' \
  --seed 122722062159589 --replay-seed c50fdd93e74f6759 --shrink
```

手元の環境で実行したところ、次のように 65 個の乱数値が 23ms で 3 個まで縮小されました。

```text
 RUN  v5.2.0-beta.2
      Replaying seed "c50fdd93e74f6759"
      Shrinking each failed test for up to 10.00s

 FAIL  src/batch.test.ts > すべてのバッチが空にならず順序を保つ
AssertionError: expected false to be true // Object.is equality
...
     Shrunk  from 65 to 3 random values in 214 tries (23ms)
       Keep  examples: [{ sizes: [101] }]
     Replay  vitest run src/batch.test.ts -t '^すべてのバッチが空にならず順序を保つ$' --shrink --seed 122722062159589 --replay-seed c50fdd93e74f6759:AQEAAwKr1arVAozVqtUK
```

`Keep` 行に表示された `examples: [{ sizes: [101] }]` から、「上限 `100` をちょうど 1 超える要素が先頭に 1 つあるだけ」で失敗することがわかります。65 個あった乱数値のうち、バグの原因と無関係な値がすべて取り除かれました。

<details>
<summary>Shrinking の精度を高める random.many と random.span の使い分け</summary>

Vitest の Shrinking は、テスト中に消費された乱数を 1 列の数値列（テープ）として記録し、そこから数値を削ったり `0` に近づけたりして最小の失敗ケースを探します。そのため、配列やオブジェクトの「どこからどこまでが 1 つのまとまりか」を `random.many` と `random.span` で伝えておくと縮小の精度が大きく変わります。

**1. 可変長配列は `random.int` + ループではなく `random.many` を使う**

```ts
// 末尾の要素しか削れない
const length = random.int(0, 10)
const sizes = Array.from({ length }, () => random.int(1, 150))

// 配列のどの位置の要素でも削れる
const sizes = random.many('sizes', () => random.int(1, 150))
```

たとえば `[40, 20, 101]` のように末尾の `101` によってテストが失敗した場合、先に `length` を決める書き方では `length` を減らすと末尾の `101` から消えてしまい、手前にある不要な `40` や `20` を削れません。`random.many` は各要素ごとに区切りを記録するため、途中の不要な要素を取り除いて `[101]` まで絞り込めます。

html> vitest-shrink-many

**2. 複数の乱数から作るオブジェクトは `random.span` で括る**

```ts
import type { RandomSource } from 'vitest'

// まとまりがなく、1 要素だけ削れると後続の乱数の意味がズレる
function createUser(random: RandomSource) {
  return {
    name: random.pick(['Alice', 'Bob', 'Carol']),
    age: random.int(18, 99),
  }
}

// 1 つのオブジェクト単位で削除・簡略化できる
function createUserWithSpan(random: RandomSource) {
  return random.span('user', () => ({
    name: random.pick(['Alice', 'Bob', 'Carol']),
    age: random.int(18, 99),
  }))
}
```

`span` がない場合、テープ上の乱数は先頭から 1 個ずつ順番に消費されるため、`name` 用の乱数だけを 1 個削ると後ろの乱数がすべて 1 つ左へズレます。その結果、本来 `age` を決めるはずだった乱数が `name` の選択に使われ、後続のユーザーまでまったく別の値に書き換わって失敗を再現できなくなります。`random.span` で括れば 1 ユーザー単位でまとめて削除されるため後続の値がズレず、ラベルが付くことで `Keep` 行にも人が読める `examples` 形式で出力されます。

html> vitest-shrink-span

</details>

また、Shrinking は同じテストを繰り返し実行するため、外部 DB やファイルへ書き込むテストでは各実行で初期状態を戻すか、対象テストで `shrink: false` を指定する必要があります。

### `examples` と `seeds` で回帰テストとして固定する

まず `src/batch.ts` の 7 行目を修正し、`current` が空かどうかのチェックを追加します。

```ts:src/batch.ts {7}
export function batchPayloads(sizes: number[], maxBatchSize: number): number[][] {
  const batches: number[][] = []
  let current: number[] = []
  let currentSize = 0

  for (const size of sizes) {
    if (current.length > 0 && currentSize + size > maxBatchSize) {
      batches.push(current)
      current = []
      currentSize = 0
    }
    current.push(size)
    currentSize += size
  }

  if (current.length > 0) {
    batches.push(current)
  }

  return batches
}
```

続いて今回見つかった境界ケースが再発しないよう、先ほどの Shrinking 出力の `Keep` 行に表示された `examples: [{ sizes: [101] }]` を `src/batch.test.ts` のテストオプションへ貼り付けます。

```ts:src/batch.test.ts {6}
import { expect, test } from 'vitest'
import { batchPayloads } from './batch.js'

test('すべてのバッチが空にならず順序を保つ', {
  repeats: 99,
  examples: [{ sizes: [101] }],
}, ({ random }) => {
  const sizes = random.many('sizes', () => random.int(1, 150))
  const batches = batchPayloads(sizes, 100)

  expect(batches.flat()).toEqual(sizes)
  expect(batches.every(batch => batch.length > 0)).toBe(true)
})
```

これで `{ sizes: [101] }` のテストケースが乱数に関係なく毎回実行されるようになります。

```text
 ✓ src/batch.test.ts (1 test) 9ms
   ✓ すべてのバッチが空にならず順序を保つ 8ms (repeat x100)
```

回帰固定のオプションには `examples` と `seeds` の 2 種類があります。どちらも指定した 1 件ごとに、`repeats` による反復より前に 1 回の実行が追加されます。

- `examples`: 外側の `random.many` / `random.span` のラベルごとに値を指定する。人が読める形で、テストコードを少し書き換えても壊れにくい
- `seeds`: Vitest が出力する 16 桁の 16 進数のシード、または `Keep` 行の `<seed>:<tape>` 形式を指定する。人には読めないが、ラベルのない乱数（後述する `fakeTimers` の開始日時など）も含めて固定できる

`Keep` 行にはラベルで表せる場合は `examples`、表せない場合は `seeds` が出力されるので、基本的には表示されたものをそのまま貼り付ければ十分です。

### 再現しない失敗の原因を特定する Divergence 検出

`repeats` または `seeds` を持つテストで失敗が起きると、Vitest は同じシードを自動でもう 1 回リプレイして再現性を検証します。この自動リプレイが通ってしまった場合（つまりシード以外の要因で結果が変わった場合）、レポートに `Reproduced` 行が追加され、原因を切り分けるヒントが表示されます。

代表的な 2 つのパターンを確認してみます。1 つ目は、モジュール変数のキャッシュが初回呼び出し時だけ未初期化になるような「状態漏れ」のケースです。

```ts:src/tax.ts
let cachedTaxRate: number | undefined

export function applyTax(price: number): number {
  // 初回呼び出し時だけ未初期化のため 0% で計算してしまうバグ
  const rate = cachedTaxRate ?? 0
  cachedTaxRate ??= 0.1
  return Math.round(price * (1 + rate))
}
```

2 つ目は、テスト外の変数（あるいは非同期処理の競合など）によって実行ごとに乱数メソッドの呼び出し方自体が変わってしまうケースです。

```ts:src/divergence.test.ts
import { expect, test } from 'vitest'
import { applyTax } from './tax.js'

test('税込価格が元の価格より高くなる（状態漏れによる非再現）', { repeats: 9 }, ({ random }) => {
  const price = random.int(100, 10_000)
  expect(applyTax(price)).toBeGreaterThan(price)
})

let toggle = false

test('リプレイ間で乱数呼び出し順が食い違うケース', { repeats: 9 }, ({ random }) => {
  toggle = !toggle
  const a = toggle ? random.int(1, 10) : random.float(0, 1)
  const b = random.int(1, 100)
  expect(a + b).toBeLessThan(50)
})
```

これを `--seed demo-seed-1` で実行すると、2 つのテストで異なる診断メッセージが出ます。

```text
 FAIL  src/divergence.test.ts > 税込価格が元の価格より高くなる（状態漏れによる非再現）
AssertionError: expected 739 to be greater than 739
...
     Failed  1 of 10 runs
 Reproduced  no, the replay passed, so the test depends on more than its seed
             └── the failed run and the replay read the same random values
     Replay  vitest run src/divergence.test.ts -t '^税込価格が元の価格より高くなる（状態漏れによる非再現）$' --seed demo-seed-1 --replay-seed 0a672557c0ae2a6c

 FAIL  src/divergence.test.ts > リプレイ間で乱数呼び出し順が食い違うケース
AssertionError: expected 54 to be less than 50
...
     Failed  4 of 10 runs
 Reproduced  no for 4 of 4 seeds (48d74f5afdb9b4b2, 94a234e85210b355, 8bcaebf4457429c1 and 1 more), so the test depends on more than its seeds
             └── seed 48d74f5afdb9b4b2
                 ├── the failed run and the replay made other random calls on random
                 └── the replay and a second replay differ at random call 1:
                       replay         random.float(0, 1) → 0.41834175204644597 (src/divergence.test.ts:13:49)
                       second replay  random.int(1, 10) → 5 (src/divergence.test.ts:13:29)
```

1 つ目は `the failed run and the replay read the same random values` と表示されており、乱数の生成自体は一致しているため、モジュール変数・キャッシュ・実時刻・I/O といったシード外の状態漏れを疑えばよいとわかります。

2 つ目は乱数の呼び出し内容自体が食い違ったため、Vitest がさらに 2 回目のリプレイを行って突き合わせ、「1 回目の乱数呼び出しで `random.float(0, 1)` と `random.int(1, 10)` に分岐した」ことを行番号・列番号付きで特定しています。非同期処理の順序競合などで乱数消費順がブレるテストの調査に役立つ出力です。

## `fakeRandom` でプロダクトコード内の乱数を制御する

実際のプロダクトコードでは、`Math.random()` や `node:crypto` の `randomUUID()` を直接呼んでいるケースが少なくありません。

```ts:src/session.ts
import { randomUUID } from 'node:crypto'

export interface SessionToken {
  id: string
  jitterMs: number
}

export function createSessionToken(): SessionToken {
  return {
    id: randomUUID(),
    jitterMs: Math.floor(Math.random() * 1000),
  }
}
```

この関数を、テストオプションに `fakeRandom: true` を指定してテストします。プロダクトコードを書き換えずに、テスト実行中の組み込み乱数関数をそのテストのシードへ紐づけられます。

```ts:src/session.test.ts {6,17}
import { expect, test } from 'vitest'
import { createSessionToken } from './session.js'

test('Math.random と randomUUID がシードから決定論的に生成される', {
  repeats: 9,
  fakeRandom: true,
}, () => {
  const token = createSessionToken()
  expect(token.id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  )
  expect(token.jitterMs).toBeGreaterThanOrEqual(0)
  expect(token.jitterMs).toBeLessThan(1000)
})

test('同じ実行シードなら同じセッション ID とジッターを返す', {
  fakeRandom: true,
}, () => {
  const token = createSessionToken()
  console.log('generated token:', token)
  expect(token.id).toBeTruthy()
})
```

同じ seed で 2 回実行すると、`randomUUID` も `Math.random()` も、2 回ともまったく同じ値を返すことが `console.log` の出力から確認できます。

```text
stdout | src/session.test.ts > 同じ実行シードなら同じセッション ID とジッターを返す
generated token: { id: '4527de8e-49f1-4822-a71b-ff996b6826c4', jitterMs: 750 }
```

`fakeRandom` が差し替える対象は次の関数です。

- `Math.random`、`crypto.getRandomValues`、`crypto.randomUUID`
- Node.js の `node:crypto`: `randomBytes`、`randomFill`、`randomFillSync`、`randomInt`、`randomUUID`

`beforeAll` のようにテストオプションを書けない場所では `vi.useFakeRandom()` と `vi.useRealRandom()` を手動で呼び出します。また、`lodash` のようにモジュール読み込み時点で `Math.random` への参照を保持するライブラリを対象にしたい場合は、`vitest.config.ts` で `fakeRandom: { enableGlobally: true }` を設定すると、セットアップファイルやテストファイルの読み込み前に差し替えが行われます。

一方で、`fakeRandom` には仕組み上の制約もあります。

- `nanoid` や `uuid` のように内部で乱数バイト列をプールして使い回すライブラリは、前のテストで余ったバイト列を消費するためテスト間で独立にならない
- `node:crypto` や `crypto.subtle` で OpenSSL が生成する暗号鍵や署名、および別ワーカー・子プロセス・`iframe` 内の乱数は差し替え対象外となる
- Node.js 22 とブラウザモードでは、並列実行テスト（`test.concurrent`）で `fakeRandom` / `vi.useFakeRandom()` を使うとエラーになる

## 決定論的シミュレーションテストを支える機能

Vitest 5.2 の Seeded Tests は単発のランダム入力テストにとどまらず、決定論的シミュレーションテスト（Deterministic Simulation Testing）を見据えた機能も備えています。決定論的シミュレーションテストとは、通信遅延や障害、処理順の入れ替わり、時間経過といった不確定要素をすべてシードで制御できる仮想環境へ置き換え、多数のシナリオを高速に反復しながら、失敗時は同じシードで再現するテスト手法です。リトライ付きキューやレートリミッター、日時・タイムアウトに依存する処理の検証に活用できます。

### `random.fork()` でパートごとに乱数源を分離する

1 つの `context.random` から順番に値を読み取ると、テストの途中に乱数呼び出しを 1 行足しただけで、それ以降に生成される値がすべて変わってしまいます。失敗したシードを調査している最中にテストコードを少し書き換えただけで、再現していたバグが消えてしまう原因になります。

そこで `random.fork(label)` を使うと、親のシードとラベルから独立した乱数列を分岐できます。次の例では、ユーザーデータと注文データでそれぞれ別の fork を作っています。

```ts:src/simulation.test.ts {4-5}
import { expect, test } from 'vitest'

test('ユーザーと注文の乱数源を独立させる', ({ random }) => {
  const users = random.fork('users')
  const orders = random.fork('orders')

  // users 側に新しい乱数呼び出しを足しても orders の値は変わらない
  const userAge = users.int(18, 99)
  const orderAmount = orders.int(100, 10_000)

  expect(userAge).toBeGreaterThanOrEqual(18)
  expect(orderAmount).toBeGreaterThanOrEqual(100)
})
```

このように分けておけば、あとから `users.pick(...)` や `users.uuid()` のような呼び出しを増やしても、`orders.int(100, 10_000)` が返す値は変わりません。複数の処理が絡むテストでも、一部を修正しただけで他の部分の再現性が崩れるのを防げます（同じソース上で同じラベルの `fork` を 2 回呼ぶと、重複を防ぐためエラーになります）。

### `expect.sometimes()` で到達しない分岐を検出する

複数シードで反復しても、「めったに起きない障害分岐が 100 回中 1 回も発生しないままテストがパスしていた」という見落としが起きることがあります。[`expect.sometimes(condition, label)`](https://main.vitest.dev/api/expect#expect-sometimes) を使うと、全反復を通じて一度も `condition` が `true` にならなかった場合だけ `NeverReachedError` でテストを失敗させられます（[Antithesis の Sometimes アサーション](https://antithesis.com/docs/best_practices/sometimes_assertions/)や QuickCheck の `cover` に着想を得た機能です）。

```ts:src/simulation.test.ts {4-5}
import { expect, test } from 'vitest'

test('expect.sometimes で到達しない分岐を検出する', { repeats: 19 }, ({ random }) => {
  const dropped = random.bool(0.001)
  expect.sometimes(dropped, 'packet dropped')
})
```

発生確率 `0.001` に対して 20 回しか実行していないため、ほとんどの場合は次のように一度も到達しなかったことを検出します。確率を `0.2` に上げて `repeats: 99` で実行すると、到達が確認されてパスします。

```text
 FAIL  src/simulation.test.ts > expect.sometimes で到達しない分岐を検出する
NeverReachedError: expect.sometimes() was never true for "packet dropped" in 20 runs
 ❯ src/simulation.test.ts:17:10
```

なお `repeats` が付いていないテストや `--replay-seed` による単体リプレイでは、`expect.sometimes()` の未到達チェックは行われません。

### `fakeTimers` の `now` 範囲で日時依存のバグを見つける

Vitest 5.2 で追加された `fakeTimers` テストオプションは、テストごとにフェイクタイマーを自動で開始・復元します。さらに `now` に `{ min, max }` の範囲を渡すと、テストのシードから開始日時を毎回選び、月初・月末や 0 時 0 分（日付の切り替わり）・1 日の最後のミリ秒といった境界日時を優先的に試します。

次の例では、「翌月の請求日を返す」つもりで `setUTCMonth(month + 1)` を呼んでいる関数のバグを 100 回の反復と Shrinking で検出します。

```ts:src/simulation.test.ts {10-14}
import { expect, test } from 'vitest'

function nextBillingDate(base = new Date()): Date {
  const next = new Date(base)
  next.setUTCMonth(next.getUTCMonth() + 1)
  return next
}

test('fakeTimers の now 範囲で月末ロールオーバーバグを検出する', {
  repeats: 99,
  shrink: true,
  fakeTimers: {
    now: { min: new Date('2024-01-01T00:00:00.000Z'), max: new Date('2026-12-31T23:59:59.999Z') },
  },
}, () => {
  const currentMonth = new Date().getUTCMonth()
  expect(nextBillingDate().getUTCMonth()).toBe((currentMonth + 1) % 12)
})
```

実行すると、2024 年 1 月 30 日に 1 か月足すと 2 月 30 日が存在せず 3 月へ繰り上がってしまうバグが最小の開始日時として報告されます。

```text
 FAIL  src/simulation.test.ts > fakeTimers の now 範囲で月末ロールオーバーバグを検出する
AssertionError: expected 2 to be 1 // Object.is equality
...
     Failed  2 of 100 runs
     Shrunk  to smaller random values in 112 tries (19ms)
     Values  fakeTimers.now → 2024-01-30T00:00:00.000Z
       Keep  seeds: ['df0d1ad02ea0a7a4:AQECDnZpdGVzdDpnbG9iYWxzDHZpdGVzdDpjbG9jawgGAAAAAAD0ve_7Dg']
```

`fakeTimers.now` にはラベルがないため、`Keep` 行には `examples` ではなく、縮小後の乱数列（テープ）をコロン以降に含んだ `<seed>:<tape>` 形式の `seeds` が出力されています。非同期処理でタイマーを待つコードには `fakeTimers: { tickMode: 'nextTimerAsync' }` を組み合わせることもできます。

## `fast-check` との位置づけと使い分け

ランダム入力の生成と Shrinking による最小化は、[fast-check](/blog/fast-check-property-based-testing) のようなプロパティベーステストライブラリが得意とする領域でもあります。

「普段の Vitest テストにランダム入力や境界値検証を手早く足したい」「プロダクトコードの `Math.random()` や `Date`・タイマーを含めてシードで再現・デバッグしたい」という用途では、テストランナーと一体化した Vitest 5.2 の Seeded Tests が自然な選択肢になるでしょう。一方、ドメイン固有の複雑なデータ構造を宣言的に合成したい場合や、安定した API で本格的なプロパティベーステストや状態機械テストを書きたい場合は、`fast-check` に分があります。

## まとめ

- Vitest 5.2 の実験的機能 Seeded Tests は、`seed` オプションで `context.random`、`fakeRandom`、`fakeTimers` の `now` 範囲、`sequence.shuffle` の 4 つの乱数源を統一管理する
- `context.random` はランダムな値を生成し、`repeats` との併用で複数パターンの境界バグを自動検出できる
- 失敗時はレポートに出力される `--replay-seed` コマンドで該当 1 件だけを再実行でき、`--shrink` を付けると `many` / `span` の構造を保ちながら最小の失敗入力へ絞り込める
- 再現した失敗ケースは、`examples` もしくは `seeds` としてテストオプションに固定し回帰テストへ組み込める
- 自動リプレイで失敗が再現しない場合は Divergence 検出が働き、状態漏れか呼び出し順の分岐かを切り分けられる
- プロダクトコード内の `Math.random()` や `node:crypto` は `fakeRandom: true` で決定論化でき、`random.fork()`・`expect.sometimes()`・`fakeTimers` の `now` 範囲を組み合わせることでシミュレーションテストまで Vitest 標準で記述できる

## 参考

- [Seeded Tests | Guide | Vitest (main)](https://main.vitest.dev/guide/seeded-tests/)
- [Random API | Vitest (main)](https://main.vitest.dev/api/random)
