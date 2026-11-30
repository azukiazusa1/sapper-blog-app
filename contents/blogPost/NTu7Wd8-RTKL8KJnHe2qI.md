---
id: NTu7Wd8-RTKL8KJnHe2qI
title: "TypeScript 製プロパティベーステストフレームワーク fast-check 入門"
slug: "fast-check-property-based-testing"
about: "AI エージェントによるコード生成が一般化するなか、具体的な入出力例ではなく「満たすべき性質」で検証するプロパティベーステストが再注目されています。この記事では TypeScript 製の fast-check と Vitest を使ったプロパティベーステストの基本的な使い方を紹介します。"
createdAt: "2026-11-30T19:35+09:00"
updatedAt: "2026-11-30T19:35+09:00"
tags: ["TypeScript", "テスト"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/6AcpmL5KhmVir2pJPzRBVz/7de071a5f88ee8929e014a8f8deeb625/edokiriko-glass_24103-768x670.png"
  title: "江戸切子のグラスのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "fast-check がテストの失敗を検出した際に行う Shrinking の役割として正しいものはどれですか？"
      answers:
        - text: "ランダム生成の試行回数を自動的に減らしてテスト時間を短縮する"
          correct: false
          explanation: "試行回数の制御は numRuns オプションで行います。Shrinking は失敗後に反例を小さく単純化する処理です。"
        - text: "ランダムに生成された反例から不要な要素を削り、失敗を再現する最小の反例へ絞り込む"
          correct: true
          explanation: "記事の通り、Shrinking は複雑な反例から不要な要素を取り除き、原因を特定しやすい最小の反例へ絞り込む処理です。"
        - text: "失敗したテストケースを自動的にスキップして残りのプロパティを継続する"
          correct: false
          explanation: "Shrinking は失敗を無視する機能ではありません。失敗を再現できる範囲で入力を単純化し、最小反例を報告します。"
        - text: "テストコード内のアサーションを書き換えて次の実行から通るようにする"
          correct: false
          explanation: "Shrinking はテストコードを変更せず、フレームワークが生成した入力値だけを段階的に縮小します。"
    - question: "特定の制約を満たすテストデータを生成する場合、.filter() より制約付き Arbitrary や .map() が推奨される理由として記事で説明されているものはどれですか？"
      answers:
        - text: ".filter() を使うと TypeScript の型推論がすべて unknown になってしまうため"
          correct: false
          explanation: "記事で挙げられている理由は型推論ではなく生成効率です。大量の値を弾くことで有効なケースが集まらなくなる点が課題です。"
        - text: ".filter() は fast-check v4 で廃止され、実行時にエラーになるため"
          correct: false
          explanation: "記事の通り .filter() は利用可能ですが、大量の値を捨てる使い方は効率低下や失敗の原因になるため避けるべきと説明しています。"
        - text: ".filter() で大量の値を捨てると生成効率が落ち、有効なケースが規定数集まらずテストが失敗することがあるため"
          correct: true
          explanation: "記事で説明している通り、生成後に条件で弾くより、制約付き Arbitrary や .map() で最初から有効な値だけを生成する方が効率的です。"
        - text: ".map() を使うとランダム生成が無効化され、常に固定値だけが返るようになるため"
          correct: false
          explanation: ".map() は元の Arbitrary が生成したランダム値を変換し、縮小（Shrinking）の仕組みも維持したまま動作します。"
    - question: "fast-check で一度見つけた反例を、将来の変更でも毎回ランダム生成より先に必ず検証したい場合に使うオプションはどれですか？"
      answers:
        - text: "examples"
          correct: true
          explanation: "記事の通り、examples に反例を登録すると、ランダム生成された入力より先に毎回必ず実行され、回帰テストとして固定できます。"
        - text: "endOnFailure"
          correct: false
          explanation: "endOnFailure は true にすると最初の失敗時点で Shrinking を行わず終了するオプションであり、固定入力を登録する機能ではありません。"
        - text: "numRuns"
          correct: false
          explanation: "numRuns はランダム入力を生成して実行する回数（デフォルトは 100）を指定するオプションです。"
        - text: "noNullPrototype"
          correct: false
          explanation: "noNullPrototype は fc.record などの Arbitrary でプロトタイプなしオブジェクトを生成しないようにするオプションです。"
    - question: "記事で紹介されているプロパティ設計パターンのうち、「カートに正の価格の商品を追加しても合計金額は減らない」という性質に当てはまるものはどれですか？"
      answers:
        - text: "冪等性（Idempotency）"
          correct: false
          explanation: "冪等性は、ソートのように同じ処理を 2 回適用しても 1 回目と結果が変わらない性質を指します。"
        - text: "ラウンドトリップ（Round-trip）"
          correct: false
          explanation: "ラウンドトリップは、エンコードとデコードのように変換と逆変換を連続適用すると元の値に戻る性質を指します。"
        - text: "順序不変・可換性（Commutativity）"
          correct: false
          explanation: "順序不変は、カート内の商品配列の並び順を入れ替えても合計金額が変わらない性質を指します。"
        - text: "単調性（Monotonicity）"
          correct: true
          explanation: "記事の通り、入力を増減させたときに出力が同じ方向へ変化する、または逆行しない性質を単調性と呼びます。"
published: true
---

AI コーディングエージェントが実装とユニットテストを短時間で生成できるようになったことで、書かれたコードが本当に仕様を満たしているかを検証する工程の重要度が高まっています。従来のユニットテストでは、開発者や AI エージェントが具体的な入力と期待出力のペアをいくつか選んで検証します。この手法は Example-Based Testing（以下、例示テスト）と呼ばれ、仕様の代表例を明文化するのに有効です。

一方で AI エージェントにテストを書かせると、既存コードの実装をなぞるだけのテストばかり書く経験があるのではないでしょうか？AI はテストを通すことを目的にするあまり、検証を通すための入力例を生成する傾向があり、仕様の本質的な性質を検証するテストが不足しがちです。また入力の組み合わせが増えるほど、人間がすべての境界値を手作業で列挙することにも限界があります。

こうした背景から、具体的な入出力例ではなく「任意の有効な入力に対して常に成り立つ性質（プロパティ）」を定義し、自動生成した大量の入力で反例を探すプロパティベーステスト（Property-Based Testing: PBT）が再び注目されています。[Anthropic の研究記事](https://www.anthropic.com/research/property-based-testing)でも、Claude にプロパティベーステストのフレームワークを組み合わせて NumPy や SciPy などの OSS からエッジケースのバグを検出した事例が報告されています。

この記事では、TypeScript 製のプロパティベーステストフレームワークである [`fast-check`](https://fast-check.dev/) を取り上げます。プロパティベーステストの基本概念を整理しながら、`fast-check` と Vitest を組み合わせた実装例を紹介します。

## プロパティベーステストとは何か

プロパティベーステストは、2000 年に Koen Claessen 氏と John Hughes 氏が発表した Haskell 向けツール [QuickCheck](https://doi.org/10.1145/351240.351266) を源流とするテスト手法です。例示テストとの違いは、テストコードに何を書くかにあります。

たとえば、数値の配列を昇順に並べ替える関数 `sortAscending` をテストする場面を考えてみましょう。例示テストでは、具体的な入力と期待値をペアで記述します。

```ts
expect(sortAscending([3, 1, 2])).toEqual([1, 2, 3]);
expect(sortAscending([])).toEqual([]);
```

しかし、このような代表例だけのテストには見逃しやすい落とし穴があります。たとえば JavaScript の `Array.prototype.sort()` に比較関数を渡し忘れると要素が文字列として辞書順に並べ替えられますが、`[3, 1, 2]` のような 1 桁の正の整数だけではこのバグを検出できず、`[10, 2]` や負の数を含む配列で初めて不具合が顕在化します。ほかにも、重複する要素を含む配列や極端に大きい数値の扱い、元の配列を破壊的に書き換えてしまう副作用なども、テストケースとしてあらかじめ思いつかなければ検証から漏れてしまいます。

これに対してプロパティベーステストでは、「どのような数値配列を渡しても、返ってきた配列は元の配列と同じ長さを持ち、隣接する要素が常に昇順になっている」「2 回ソートしても 1 回ソートした結果と一致する」といった、すべての有効な入力に共通するルール（性質）を記述します。フレームワーク側がそのルールに反する入力（反例）を見つけようと、ランダムな入力を自動で生成して繰り返し実行します。

プロパティベーステストは主に次の 3 つの要素で構成されます。

- `Arbitrary`: テスト入力の生成と、失敗時に入力を小さく単純化する縮小（Shrinking）の仕組みをまとめたもの
- `Property`: 生成された入力を受け取り、対象コードが満たすべき性質を検証する関数
- `Shrinking`: テストが失敗した際、ランダムに生成された複雑な反例から不要な要素を削ぎ落とし、失敗を再現する最小の反例へ絞り込む処理

:::info
`fast-check` は単純な一様ランダムではなく、`0` や空文字列、空配列、極端な整数といったバグが潜みやすい境界値を優先的に混ぜるバイアス付き生成を標準で備えています。
:::

## fast-check のセットアップと基本的な使い方

`fast-check` はテストランナーに依存しないライブラリです。Vitest や Jest、Node.js 標準のテストランナーなど、任意のテストフレームワークと組み合わせて使えます。ここでは Vitest を使った環境を例に進めます。

まず `fast-check` と `vitest` を開発依存としてインストールします。

```bash
npm install --save-dev fast-check vitest
```

続いて、先ほどの `sortAscending` に対する最小のプロパティベーステストを書いてみましょう。`fc.property` で使用する `Arbitrary` と検証関数を定義し、`fc.assert` で実行します。

```ts:src/basic.test.ts
import fc from "fast-check";
import { describe, expect, it } from "vitest";

function sortAscending(values: readonly number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

describe("基本的なプロパティベーステスト", () => {
  it("ソート後の配列は元の配列と長さが等しく、昇順に並ぶ", () => {
    fc.assert(
      fc.property(fc.array(fc.integer()), (numbers) => {
        const sorted = sortAscending(numbers);

        expect(sorted).toHaveLength(numbers.length);
        for (let i = 1; i < sorted.length; i++) {
          expect(sorted[i - 1]).toBeLessThanOrEqual(sorted[i]);
        }
      }),
    );
  });

  it("2 回ソートしても 1 回ソートした結果と一致する（冪等性）", () => {
    fc.assert(
      fc.property(fc.array(fc.integer()), (numbers) => {
        const once = sortAscending(numbers);
        const twice = sortAscending(once);

        expect(twice).toEqual(once);
      }),
    );
  });
});
```

このコードでは `fc.array(fc.integer())` によって、`number[]` 型の配列を生成する `Arbitrary` を組み立てています。`fc.assert` はデフォルトで 100 回のランダム入力を生成し、コールバック関数を実行します。コールバック関数が例外を投げる（Vitest の `expect` が失敗する）か、`false` を返した場合にテスト失敗とみなされます。

`npx vitest run` を実行すると、各テストケースがそれぞれ 100 パターンの自動生成配列（空配列、負の数、重複値、32 ビット整数の境界値など）に対して検証され、すべてパスします。

```text
 RUN  v5.1.2

 ✓ src/basic.test.ts (2 tests) 10ms
   ✓ 基本的なプロパティベーステスト (2)
     ✓ ソート後の配列は元の配列と長さが等しく、昇順に並ぶ 7ms
     ✓ 2 回ソートしても 1 回ソートした結果と一致する（冪等性） 2ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  21:03:07
   Duration  124ms (transform 41%, import 32%, tests 23%, worker 4%)
```

実際に `fc.sample(fc.array(fc.integer()), { numRuns: 100 })` で生成される配列の一部を抜粋すると、空配列や負の数、`0`、32 ビット符号付き整数の最大値（`2147483647`）などが混ざった入力が自動で渡されていることがわかります。

```text
[]
[-20, 1789811753]
[313098291, -936321574, 2147483647]
[-938247747, -4, -1940970518, 1755819559, -1108417337, -2147483647, -2142699944, 16, 0, 630822387]
[1, -317889584, 1702336078]
```

## カスタム Arbitrary でドメインデータを生成する

ソートのようなプリミティブ配列の例で仕組みを掴んだら、次は実際のアプリケーションで扱うドメインオブジェクトのテストに進みます。ここでは、EC サイトのショッピングカートにおける「商品一覧とクーポンから割引後の合計金額を計算するロジック」を題材にします。

まず、商品とクーポンの型、および小計計算の関数を定義します。クーポンには割合で値引きする `percentage` と、定額を差し引く `fixed` の 2 種類があります。

```ts:src/cart.ts
export type CartItem = {
  id: string;
  unitPrice: number;
  quantity: number;
};

export type Coupon =
  | { type: "percentage"; percent: number }
  | { type: "fixed"; amount: number };

export function calculateSubtotal(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}
```

業務ロジックをテストする際は、単価が 1 円以上であることや割引率が 0〜100% に収まることなど、ドメインの前提条件を満たす有効な入力だけを大量に自動生成する必要があります。この型に対応するテストデータを生成するには、`fast-check` が用意しているビルトインの `Arbitrary` を組み合わせてカスタム `Arbitrary` を作ります。

```ts
import fc from "fast-check";
import type { CartItem, Coupon } from "./cart.js";

const cartItemArb: fc.Arbitrary<CartItem> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 12 }),
  unitPrice: fc.integer({ min: 1, max: 100_000 }),
  quantity: fc.integer({ min: 1, max: 50 }),
});

const percentageCouponArb: fc.Arbitrary<Coupon> = fc.record({
  type: fc.constant("percentage" as const),
  percent: fc.integer({ min: 0, max: 100 }),
});

const fixedCouponArb: fc.Arbitrary<Coupon> = fc.record({
  type: fc.constant("fixed" as const),
  amount: fc.integer({ min: 0, max: 50_000 }),
});

const couponArb: fc.Arbitrary<Coupon> = fc.oneof(
  percentageCouponArb,
  fixedCouponArb,
);

const cartItemsArb = fc.array(cartItemArb, { maxLength: 20 });
const couponsArb = fc.array(couponArb, { maxLength: 5 });
```

この定義では、4 つのビルトイン `Arbitrary` を合成してドメイン型を組み立てています。

- `fc.record`: 各プロパティに対応する `Arbitrary` を指定してオブジェクトを生成する
- `fc.constant`: 指定した定数を返す
- `fc.oneof`: 複数の `Arbitrary` からランダムに 1 つ選んで生成する
- `fc.integer({ min, max })` / `fc.string({ minLength, maxLength })`: 業務上の有効範囲に収まる数値や文字列を生成する

TypeScript の型推論が働くため、`fc.Arbitrary<CartItem>` のように注釈を付けておけば、プロパティ名や型の食い違いをコンパイル時に検出できます。

### 生成する値に制約を課す

カスタム `Arbitrary` を書くとき、「正の偶数だけ欲しい」「100 の倍数の単価だけ欲しい」といった制約を課したい場面があります。`fast-check` には生成後の値を弾く `.filter()` や、プロパティの冒頭で前提条件を宣言する `fc.pre()` が用意されていますが、これらで大量の値を捨てると生成効率が落ち、有効なケースが規定数集まらずテストが失敗することがあります。

可能な限り、生成の段階から有効な値しか作らない構成を優先します。たとえば「100 円単位の単価を持つ商品」を作る場合、`.map()` で整数を 100 倍に変換する方法が推奨されます。

```ts
const multiplesOf100ItemArb: fc.Arbitrary<CartItem> = fc
  .integer({ min: 1, max: 1_000 })
  .map((units) => ({
    id: "item",
    unitPrice: units * 100,
    quantity: 1,
  }));
```

:::note
`fast-check` v4 ではエッジケースをより積極的に検出するため、デフォルトの生成範囲が厳しくなっています。たとえば `fc.date()` はデフォルトで `Invalid Date` を含み、オブジェクト系の `Arbitrary` はプロトタイプを持たないオブジェクト（`Object.create(null)` 相当）を生成する場合があります。プロトタイプが存在することを前提とするテストや、有効な `Date` のみを扱いたい場合は、`fc.date({ noInvalidDate: true })` や `fc.record(..., { noNullPrototype: true })` のようにオプションで制御できます。
:::

## バグの発見と失敗の再現

ここからは、実際にバグを含むカート計算関数に対して `fast-check` を実行し、バグを検出してから Shrinking によって最小反例を特定する流れを紹介します。

次の `calculateCartTotalBuggy` は、一見すると問題なさそうな割引計算の実装です。小計を求めたあと、クーポンを順に適用しています。クーポンの種類が `percentage` の場合は小数点以下を切り捨て、`fixed` の場合はそのまま差し引きます。

```ts:src/cart.ts
export function calculateCartTotalBuggy(
  items: readonly CartItem[],
  coupons: readonly Coupon[],
): number {
  const subtotal = calculateSubtotal(items);

  return coupons.reduce((total, coupon) => {
    if (coupon.type === "percentage") {
      return Math.floor(total * (1 - coupon.percent / 100));
    }
    return total - coupon.amount;
  }, subtotal);
}
```

たとえば 1,000 円の商品に 10% オフクーポンを適用すれば `900` 円、500 円の商品に 100 円引きクーポンを適用すれば `400` 円を返します。よくある代表値だけを並べた例示テストでは、この実装は問題なく通過するでしょう。しかし、この関数には 2 つのバグが潜んでいます。

2 つのバグをプロパティベーステストで明らかにしていきましょう。まず 1 つ目の性質として、「割引後の合計金額は常に 0 以上、かつ割引前の小計以下でなければならない」という不変条件をテストします。

```ts
fc.assert(
  fc.property(cartItemsArb, couponsArb, (items, coupons) => {
    const subtotal = calculateSubtotal(items);
    const total = calculateCartTotalBuggy(items, coupons);

    expect(total).toBeGreaterThanOrEqual(0);
    expect(total).toBeLessThanOrEqual(subtotal);
  }),
);
```

このテストをそのまま実行すると、1 回目の試行で失敗が検出され、次のようなエラーレポートが出力されます。

```text
Property failed after 1 tests
{ seed: 1861612236, path: "0:1:0:0:2:1:1:1:1:1:1:1:1:1:1:1:1:1:2", endOnFailure: true }
Counterexample: [[],[{"type":"fixed","amount":1}]]
Shrunk 18 time(s)
```

報告された反例（`Counterexample`）は「空のカートに 1 円引きの定額クーポンを 1 枚適用したケース」です。このシンプルな入力を見れば、定額クーポンの差し引き時に 0 円未満を防ぐガードが抜けていることが一目でわかります。

ここで注目したいのが末尾の `Shrunk 18 time(s)` です。実はランダム生成で最初に見つかった失敗ケースはもっと複雑ですが、`fast-check` は失敗後に自動で入力を少しずつ削ぎ落とす Shrinking（縮小）を行い、同じ失敗を再現できる最小の反例へ絞り込んでくれます。

Shrinking が動かなかった場合に元の反例がどう見えるか確かめるため、`fc.assert` の第 2 引数に `endOnFailure: true` を渡して Shrinking を無効にして同じ試行を実行すると、最初に見つかった複雑な反例がそのまま出力されます。

```text
Property failed after 1 tests
{ seed: 1861612236, path: "0", endOnFailure: true }
Counterexample: [[],[{__proto__:null,"type":"fixed","amount":31639},{__proto__:null,"type":"fixed","amount":3847},{__proto__:null,"type":"percentage","percent":68},{__proto__:null,"type":"fixed","amount":42129},{__proto__:null,"type":"fixed","amount":12977}]]
Shrunk 0 time(s)
```

最初の失敗入力には 5 枚ものクーポン（31,639 円引き、3,847 円引き、68% オフ、42,129 円引き、12,977 円引き）が含まれています。もし Shrinking がなければ「パーセント割引と定額割引の組み合わせが悪いのか」「クーポンが 5 枚あると壊れるのか」と余計な切り分けが必要になるところでした。`fast-check` が 18 回の Shrinking で不要なクーポン 4 枚を取り除き、定額クーポンの金額も `1` まで縮めてくれたおかげで、原因を即座に特定できます。

2 つ目のバグは、より気づきにくい浮動小数点の誤差です。小計が 100 の倍数のとき、整数パーセントの割引を適用すれば「割引後の合計金額 + 割引額 === 小計」が常に成り立つはずです。先ほど `.map()` で定義した `multiplesOf100ItemArb` を使って検証します。

```ts
fc.assert(
  fc.property(
    multiplesOf100ItemArb,
    fc.integer({ min: 0, max: 100 }),
    (item, percent) => {
      const total = calculateCartTotalBuggy([item], [
        { type: "percentage", percent },
      ]);
      const expectedDiscount = (item.unitPrice / 100) * percent;

      expect(total + expectedDiscount).toBe(item.unitPrice);
    },
  ),
);
```

これを実行すると、次のエラーレポートが出力されます。

```text
Property failed after 12 tests
{ seed: 1860626919, path: "11:1:0:0:0:2", endOnFailure: true }
Counterexample: [{"id":"item","unitPrice":900,"quantity":1},54]
Shrunk 5 time(s)
```

12 回目の試行で失敗を検知し、5 回の Shrinking で「900 円の商品に対する 54% 割引」という反例が見つかりました。JavaScript の IEEE 754 浮動小数点数では `1 - 54 / 100` が `0.45999999999999996` になり、`900 * (1 - 54 / 100)` は `413.99999999999994` となります。これを `Math.floor` で切り捨てた結果、本来 414 円になるべき合計金額が 413 円になっていました。10% オフや 20% オフ、50% オフといった人間や AI エージェントが書きがちな代表値では再現しないバグです。

ランダム生成を使うテストでは「CI で落ちたケースをローカルで再現できるか」が気になるところです。`fast-check` は擬似乱数生成器を `seed` で決定的に制御しており、エラー出力に含まれる `{ seed, path, endOnFailure }` をそのまま `fc.assert` の第 2 引数へ渡すことで、失敗した反例だけを 1 回で再現できます。

```ts
fc.assert(
  fc.property(
    multiplesOf100ItemArb,
    fc.integer({ min: 0, max: 100 }),
    (item, percent) => {
      const total = calculateCartTotalBuggy([item], [
        { type: "percentage", percent },
      ]);
      const expectedDiscount = (item.unitPrice / 100) * percent;

      expect(total + expectedDiscount).toBe(item.unitPrice);
    },
  ),
  { seed: 1860626919, path: "11:1:0:0:0:2", endOnFailure: true },
);
```

この設定で実行すると、即座に同じ反例で失敗します。

```text
Property failed after 1 tests
{ seed: 1860626919, path: "11:1:0:0:0:2", endOnFailure: true }
Counterexample: [{"id":"item","unitPrice":900,"quantity":1},54]
Shrunk 0 time(s)
```

### バグの修正と `examples` による回帰テストの固定

見つかった 2 つのバグを修正した実装が `calculateCartTotal` です。パーセント割引は整数同士を掛けてから 100 で割ることで浮動小数点の中間誤差を避け、定額割引には `Math.max(0, ...)` で下限を設けています。

```ts:src/cart.ts {9, 11}
export function calculateCartTotal(
  items: readonly CartItem[],
  coupons: readonly Coupon[],
): number {
  const subtotal = calculateSubtotal(items);

  return coupons.reduce((total, coupon) => {
    if (coupon.type === "percentage") {
      return Math.floor((total * (100 - coupon.percent)) / 100);
    }
    return Math.max(0, total - coupon.amount);
  }, subtotal);
}
```

さらに、一度発見した反例が将来の変更で再発しないようにするには `fc.assert` の `examples` オプションに反例を登録します。`examples` に指定した入力は、ランダム生成された入力よりも先に毎回必ず実行されます。

このとき、反例はそれを検出したプロパティの `examples` に登録する点に注意してください。たとえば 900 円 × 54% の反例を 1 つ目のプロパティ（0 以上・小計以下）に登録しても、バグのある実装が返す 413 円はこの条件を満たすため、テストは通過してしまいます。

```ts {10, 26}
fc.assert(
  fc.property(cartItemsArb, couponsArb, (items, coupons) => {
    const subtotal = calculateSubtotal(items);
    const total = calculateCartTotal(items, coupons);

    expect(Number.isInteger(total)).toBe(true);
    expect(total).toBeGreaterThanOrEqual(0);
    expect(total).toBeLessThanOrEqual(subtotal);
  }),
  { examples: [[[], [{ type: "fixed", amount: 1 }]]] },
);

fc.assert(
  fc.property(
    multiplesOf100ItemArb,
    fc.integer({ min: 0, max: 100 }),
    (item, percent) => {
      const total = calculateCartTotal([item], [
        { type: "percentage", percent },
      ]);
      const expectedDiscount = (item.unitPrice / 100) * percent;

      expect(total + expectedDiscount).toBe(item.unitPrice);
    },
  ),
  { examples: [[{ id: "item", unitPrice: 900, quantity: 1 }, 54]] },
);
```

1 つ目のプロパティには、合計金額が円単位の整数であることを確かめる `Number.isInteger` の検証も追加しています。これにより、ランダム探索の強みを維持しながら、既知の不具合に対する決定的な回帰テストを同じテストケース内に残せます。

## 実務でプロパティをどう設計するか

プロパティベーステストを導入する際、最初のハードルになりやすいのが「何の性質をプロパティとして書けばよいか」という点です。テストコードの中で実装と同じ計算ロジックを書き直してしまうと、実装と同じバグをテスト側にも持ち込んでしまいます。

実装の詳細に依存せずに仕様を言い換えるため、実務では次のような定番のパターンから当てはまるものを探すのが有効です。こうしたプロパティ設計のパターンは、Scott Wlaschin 氏の記事「Choosing properties for property-based testing」でも体系的に整理されています。

https://fsharpforfunandprofit.com/posts/property-based-testing-2/

- 不変条件（Invariant）: 入力にかかわらず出力が常に満たす範囲や型、制約を検証する（例: 合計金額は 0 以上・小計以下の整数である）
- 順序不変・可換性（Commutativity）: 入力の並び順を変えても結果が変わらないことを検証する（例: カート内の商品配列を逆順にしても合計金額が同じ）
- 単調性（Monotonicity）: 入力を増減させたとき、出力が同じ方向へ変化する、または逆行しないことを検証する（例: 正の価格の商品を追加しても合計金額が減らない）
- 冪等性（Idempotency）: 同じ処理を 2 回適用しても 1 回目の結果と一致することを検証する（例: ソート、文字列の正規化、重複除去）
- ラウンドトリップ（Round-trip）: 変換と逆変換を連続適用すると元の値に戻ることを検証する（例: `JSON.parse(JSON.stringify(x))` や独自フォーマットの `decode(encode(x))`）
- オラクル比較（Oracle / Differential Testing）: 高速化やリファクタリングを行った実装の出力が、単純だが正しさが明らかな基準実装（オラクル）と一致することを検証する

EC カートの例に順序不変と単調性を加えると、次のように実装ロジックを複製せずに仕様を検証できます。

```ts:src/cart.test.ts
it("カート内の商品順序を入れ替えても合計金額は変わらない（順序不変）", () => {
  fc.assert(
    fc.property(cartItemsArb, couponsArb, (items, coupons) => {
      const reversed = [...items].reverse();

      expect(calculateCartTotal(reversed, coupons)).toBe(
        calculateCartTotal(items, coupons),
      );
    }),
  );
});

it("商品を追加しても合計金額は減らない（単調性）", () => {
  fc.assert(
    fc.property(
      cartItemsArb,
      cartItemArb,
      couponsArb,
      (items, extraItem, coupons) => {
        const before = calculateCartTotal(items, coupons);
        const after = calculateCartTotal([...items, extraItem], coupons);

        expect(after).toBeGreaterThanOrEqual(before);
      },
    ),
  );
});
```

また、パーサーやシリアライザーのような変換処理を扱う場合は、ラウンドトリップのパターンが特に効果的です。

```ts
fc.assert(
  fc.property(fc.array(fc.tuple(fc.string(), fc.string())), (entries) => {
    const encoded = new URLSearchParams(entries).toString();
    const decoded = [...new URLSearchParams(encoded).entries()];

    expect(decoded).toEqual(entries);
  }),
);
```

このように「正解の具体的な値」を計算できなくても、「満たすべき関係性」だけを切り出して検証できる点がプロパティベーステストの強みです。

:::info
`fast-check` はこの記事で扱った純粋関数のテストにとどまらず、状態を持つシステムへランダムな操作列を適用してモデルと突き合わせる [Model-Based Testing](https://fast-check.dev/docs/advanced/model-based-testing/)（`fc.commands` / `fc.modelRun`）や、非同期処理の完了順を意図的に入れ替えて競合状態を検出する [`fc.scheduler()`](https://fast-check.dev/docs/tutorials/detect-race-conditions/) も備えています。
:::

## Vitest との連携

Vitest を使っているプロジェクトでは、公式コネクタの [`@fast-check/vitest`](https://github.com/dubzzz/fast-check/tree/main/packages/vitest) を導入すると `fc.assert` と `fc.property` のネストを省いて記述できます。さらに、Vitest の `beforeEach` / `afterEach` フックがプロパティの各試行ごとに自動で実行され、`test.skip.prop` や `it.prop` といった記法もそのまま利用できます。

```bash
npm install --save-dev @fast-check/vitest
```

`vitest` の `test` の代わりに `@fast-check/vitest` から `test` と `fc` をインポートすると、`test.prop` が使えるようになります。`Arbitrary` は配列記法とオブジェクト（レコード）記法のどちらでも渡せます。

```ts:src/cart.vitest.test.ts
import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
  calculateCartTotal,
  calculateSubtotal,
  type CartItem,
  type Coupon,
} from "./cart.js";

const cartItemArb: fc.Arbitrary<CartItem> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 12 }),
  unitPrice: fc.integer({ min: 1, max: 100_000 }),
  quantity: fc.integer({ min: 1, max: 50 }),
});

const couponArb: fc.Arbitrary<Coupon> = fc.oneof(
  fc.record({
    type: fc.constant("percentage" as const),
    percent: fc.integer({ min: 0, max: 100 }),
  }),
  fc.record({
    type: fc.constant("fixed" as const),
    amount: fc.integer({ min: 0, max: 50_000 }),
  }),
);

describe("@fast-check/vitest との連携", () => {
  test.prop([
    fc.array(cartItemArb, { maxLength: 20 }),
    fc.array(couponArb, { maxLength: 5 }),
  ])("合計金額は 0 以上・小計以下に収まる", (items, coupons) => {
    const subtotal = calculateSubtotal(items);
    const total = calculateCartTotal(items, coupons);

    expect(total).toBeGreaterThanOrEqual(0);
    expect(total).toBeLessThanOrEqual(subtotal);
  });

  test.prop(
    {
      items: fc.array(cartItemArb, { maxLength: 20 }),
      percent: fc.constant(100),
    },
    { numRuns: 200 },
  )("100% 割引クーポンを適用すると合計金額は必ず 0 円になる", ({ items, percent }) => {
    const total = calculateCartTotal(items, [{ type: "percentage", percent }]);
    expect(total).toBe(0);
  });
});
```

`test.prop` の第 2 引数には、実行回数や再現を制御するパラメータを指定できます。よく使うオプションは次のとおりです。

- `numRuns`: ランダム入力を生成して実行する回数を指定する（デフォルトは `100`）
- `examples`: ランダム生成の前に毎回必ず実行する固定の入力配列を指定する
- `seed`: 擬似乱数生成器の初期シード値を指定する。同じ `seed` を渡すと同一の入力列を再現できる
- `path`: 失敗レポートに出力される探索経路を指定する。`seed` と組み合わせることで特定の反例を直接再実行できる
- `endOnFailure`: `true` にすると最初の失敗時点で Shrinking を行わず即座に終了する

## まとめ

- AI エージェントが実装とテストを同時に生成する開発では、具体的な代表値だけを検証する例示テストだけでは実装と同じ盲点を引き継ぎやすく、満たすべき性質を自動生成データで検証するプロパティベーステストの重要性が高まっている
- プロパティベーステストは、入力生成と縮小を担う `Arbitrary`、満たすべき性質を記述する `Property`、失敗時に最小の反例へ絞り込む `Shrinking` の 3 要素で構成される
- `fast-check` では `fc.record` や `fc.oneof`、`fc.array` を組み合わせて型安全なカスタム `Arbitrary` を定義できる。制約のあるデータは `.filter()` で弾くよりも制約付き `Arbitrary` や `.map()` で最初から有効な値だけを生成する方が効率的である
- 失敗時に出力される `Counterexample` は Shrinking によって最小化され、`seed` と `path` を指定すれば 1 回の試行で決定的に再現できる。見つけた反例は `examples` オプションへ追加して回帰テストとして固定できる
- どのような性質をプロパティとして書くかは、実装の詳細に依存せずに仕様を言い換えることが重要であり、不変条件・順序不変・単調性・冪等性・ラウンドトリップ・オラクル比較といった定番のパターンから当てはまるものを探すのが有効である
- `@fast-check/vitest` を使うと、Vitest の `test` / `it` 記法のまま `test.prop` / `it.prop` が使え、各試行ごとに `beforeEach` / `afterEach` フックが自動で実行される

## 参考

- [fast-check 公式ドキュメント](https://fast-check.dev/)
- [dubzzz/fast-check - GitHub](https://github.com/dubzzz/fast-check)
- [Finding bugs with Claude and property-based testing - Anthropic](https://www.anthropic.com/research/property-based-testing)
- [QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs (ICFP '00)](https://doi.org/10.1145/351240.351266)
- [Choosing properties for property-based testing - F# for Fun and Profit](https://fsharpforfunandprofit.com/posts/property-based-testing-2/)
