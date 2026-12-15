---
id: QAe78CGZ27AA-Dp4mzF1N
title: "Reproducing and Shrinking Randomized Tests with Seeded Tests in Vitest 5.2"
slug: "vitest-5-2-seeded-tests"
about: "Tests that use random input are hard to reproduce when they fail. Vitest 5.2 introduces experimental Seeded Tests, which manage all randomness from one seed. This article covers context.random, repeats, --replay-seed, shrinking, and fakeRandom."
createdAt: "2026-12-14T23:54+09:00"
updatedAt: "2026-12-14T23:54+09:00"
tags: ["Vitest", "testing"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/3ra0YZOKMcysBt6q7QLUVl/b8efccc994b591a45680a0726ffa424b/katsu-curry_24171-768x630.png"
  title: "カツカレーのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "A test with `repeats` fails, but the automatic replay does not reproduce the failure, and the `Reproduced` line says `the failed run and the replay read the same random values`. What should you suspect first?"
      answers:
        - text: "Factors outside the seed, such as state leaking through module variables or caches, the real clock, or I/O"
          correct: true
          explanation: "As verified in the article, when the failed run and the replay read the same random values but produce different results, the cause is not the randomness but something outside the seed, such as leaked state, the real clock, or I/O."
        - text: "An async race made the first and second replays call different random methods"
          correct: false
          explanation: "When the random calls themselves differ, Vitest reports `made other random calls` or `differ at random call ...` together with line and column numbers."
        - text: "The seed was not recorded correctly because `shrink: true` was not set in the test options"
          correct: false
          explanation: "The automatic replay that checks reproducibility runs for tests with `repeats` or `seeds`, whether or not `shrink` is enabled."
        - text: "A string such as a commit hash was passed to `--seed` instead of a number"
          correct: false
          explanation: "The `seed` option in Vitest 5.2 accepts any string by design, so a string seed does not make a failure non-reproducible."
    - question: "What is the purpose of using `expect.sometimes(condition, label)` in a test with `repeats`?"
      answers:
        - text: "To check that `condition` is `true` in every iteration, failing if it is ever `false`"
          correct: false
          explanation: "Failing as soon as the value is `false` is what a regular `expect(condition).toBe(true)` does. `expect.sometimes()` does not fail immediately when the condition is `false`."
        - text: "To extract only the iterations where the condition was `true` and write them back to `examples` automatically"
          correct: false
          explanation: "There is no feature that writes back to `examples` automatically. `expect.sometimes()` is an assertion that checks whether a particular branch was reached."
        - text: "To fail with `NeverReachedError` if `condition` was never `true` across all iterations, so a test cannot pass without ever reaching that branch"
          correct: true
          explanation: "As explained in the article, it throws `NeverReachedError` so that a test does not pass across all iterations without a rare failure branch ever occurring."
        - text: "To force the branch to be reached even in a single replay with `--replay-seed`, re-running until it is reached"
          correct: false
          explanation: "As the article explains, the never-reached check is skipped for tests without `repeats` and for single replays with `--replay-seed`."
published: true
---
!> The Seeded Tests features covered in this article are experimental features introduced in Vitest 5.2 (`v5.2.0-beta.2`, released December 10, 2026), which is a prerelease as of December 14, 2026. The behavior and option names may change before the stable 5.2.0 release.

In everyday unit tests, you verify behavior by listing fixed inputs and their expected outputs that you came up with in advance. However, for logic with many combinations of boundary values, or for code that depends on the length or order of an array, the representative cases a person thinks of tend to miss edge cases. Generating random inputs automatically lets you try combinations nobody anticipated and makes edge-case bugs easier to find. But if you use `Math.random()` directly, a failure that happens by chance in CI cannot be reproduced with the same input, which makes the investigation hard.

[Seeded Tests](https://main.vitest.dev/guide/seeded-tests/), introduced experimentally in Vitest 5.2, manage the entire test run with a single seed value (`seed`). The test runner consistently handles everything from generating random inputs, verifying with many seeds, replaying a single failed seed, and minimizing the input (shrinking), to pinning the case as a regression test.

This article introduces how Seeded Tests in Vitest 5.2 work and walks through a practical workflow.

## Problems with Tests That Use Randomness

When you write tests with random inputs on your own, you run into two problems.

- The failing input is lost: if a test calls `Math.random()` or a pseudo-random generator you seeded yourself, you cannot rerun the same case unless you logged the seed at the moment of failure
- The random sequence shifts when the test setup changes: if a single random generator is shared across a file or the whole process, adding another test or filtering with `-t` changes how many random values are consumed, and the same seed no longer reproduces the failure

To solve these problems, Vitest 5.2 adds [`context.random`](https://main.vitest.dev/api/random), which generates seed-based random values directly from the test context, and the [`seed`](https://main.vitest.dev/config/seed) option, which unifies the random sources of the whole run.

In the following example, the test receives `random` from its function argument and generates random values such as a UUID, an integer, and a boolean without any external random library.

```ts
import { expect, test } from 'vitest'

test('round-trips an object through JSON stringify and parse', ({ random }) => {
  const user = {
    id: random.uuid(),
    age: random.int(0, 120),
    active: random.bool(),
  }
  expect(JSON.parse(JSON.stringify(user))).toEqual(user)
})
```

This test generates different values on every run, and when it fails you can reproduce the same values with the seed printed in the report. The `seed` option accepts not only numbers but any string (for example, a Git commit hash), and a single run seed controls the following four random sources together.

- Random values generated in test code (`context.random`)
- `Math.random()` and `crypto` functions in the code under test (`fakeRandom` / `vi.useFakeRandom()`)
- The start time of fake timers (a `now` range in `fakeTimers`)
- The order of files and tests when shuffling (`sequence.shuffle`)

:::note
Earlier versions of Vitest already had a `sequence.seed` option, a numeric seed for reproducing the order of tests shuffled with `sequence.shuffle`. In Vitest 5.2, a single seed now controls randomness in tests and fake timers as well, and it was promoted to the top-level `seed` option, so `sequence.seed` is deprecated.
:::

## A Boundary Bug That Fixed-Input Tests Miss

To make the role of Seeded Tests concrete, consider a function `batchPayloads` that takes an array of payload sizes and splits it into batches whose total stays within the limit `maxBatchSize`.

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

This function has a bug on line 7. When the first element exceeds the limit `maxBatchSize` while `current` is still empty, `currentSize + size > maxBatchSize` is true, and an empty array `[]` is pushed to `batches`.

Tests that list fixed inputs easily miss this bug unless you think of this exact ordering, "the first element exceeds the limit", in advance. In fact, the following test passes.

```ts:src/batch.test.ts
import { expect, test } from 'vitest'
import { batchPayloads } from './batch.js'

test('splits payloads into batches by size limit', () => {
  expect(batchPayloads([30, 40, 50], 100)).toEqual([[30, 40], [50]])
  expect(batchPayloads([30, 120], 100)).toEqual([[30], [120]])
  expect(batchPayloads([], 100)).toEqual([])
})
```

Even though the second assertion, `[30, 120]`, includes a value above the limit, the bug does not show up unless that value appears in the position that triggers it.

## Verifying with Many Seeds Using `context.random` and `repeats`

To try Seeded Tests in Vitest 5.2, install the prerelease version (the latest as of December 14, 2026 is `5.2.0-beta.2`).

```bash
npm install --save-dev vitest@5.2.0-beta.2
```

Add a test to the earlier `src/batch.test.ts` that receives [`random`](https://main.vitest.dev/api/random) from the test context passed as the function argument, and sets the number of iterations with the `repeats` option.

```ts:src/batch.test.ts
import { expect, test } from 'vitest'
import { batchPayloads } from './batch.js'

test('keeps every batch non-empty and preserves order', { repeats: 99 }, ({ random }) => {
  const sizes = random.many('sizes', () => random.int(1, 150))
  const batches = batchPayloads(sizes, 100)

  expect(batches.flat()).toEqual(sizes)
  expect(batches.every(batch => batch.length > 0)).toBe(true)
})
```

`repeats: 99` reruns the test 99 times in addition to the first run, so the test runs 100 times in total. `random.many('sizes', () => random.int(1, 150))` generates a variable-length array of integers between `1` and `150` inclusive (the first argument, `'sizes'`, is a label used by shrinking and `examples`, described later).

When you run this test as usual without any special flags, Vitest generates a new run seed automatically each time, verifies the test with 100 different seeds, and prints a failure report like the following.

```text
 FAIL  src/batch.test.ts > keeps every batch non-empty and preserves order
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
     Replay  vitest run src/batch.test.ts -t '^keeps every batch non-empty and preserves order$' --seed 122722062159589 --replay-seed c50fdd93e74f6759

 Test Files  1 failed (1)
      Tests  1 failed | 1 passed (2)
       Seed  122722062159589
```

The output contains three pieces of information for debugging.

- `Failed`: the number of runs out of 100 that failed on the same line (`28 of 100 runs`). Seeds that failed on the same line are grouped into one block
- `Replay`: a ready-to-copy command that reproduces just one of the failed seeds
- `Seed`: the run seed for the whole test run (`122722062159589`). Passing `--seed 122722062159589` next time reproduces the same values

### Main Methods of `context.random` and Edge-Case Bias

`context.random` provides methods that generate numbers, arrays, strings, and more.

- `int(min, max, options?)` / `float(min?, max?, options?)`: return an integer in `[min, max]` or a float in `[min, max)`
- `bool(probability?)`: returns `true` with the given probability (default `0.5`)
- `pick(items)` / `weighted(entries)`: pick one element from an array, uniformly or by weight
- `shuffle(items)` / `sample(items, count)` / `subset(items)`: return a shuffled copy, a sample without duplicates, or an order-preserving subset, without modifying the original array
- `string(length, alphabet?)` / `bytes(length)` / `uuid()`: return a string (printable ASCII, 95 characters, by default), a `Uint8Array`, or a UUID v4
- `many(label, fn, options?)` / `span(label, fn)` / `fork(label)`: define structural boundaries for shrinking or independent random streams

`int` and `float` are uniformly distributed by default, but if you pass `{ edgeCases: true }`, about 1 in 16 calls returns an edge case (`min`, `max`, `0`, `1`, or `-1` for `int`; `min`, `0`, or the largest float below `max` for `float`). This is useful when you want to target bugs around `0` or the upper limit in a large numeric range.

## Replaying Failed Seeds, Shrinking, and Pinning Regression Tests

After random inputs reveal a failure, there are three things to do.

- Replay the failed seed
- Shrink
- Pin it as a regression test

### Replaying Only the Failed Case with `--replay-seed`

Run the `Replay` line from the earlier failure report as is.

```bash
npx vitest run src/batch.test.ts -t '^keeps every batch non-empty and preserves order$' \
  --seed 122722062159589 --replay-seed c50fdd93e74f6759
```

`--seed` aligns the random sources of the whole run, such as code outside tests and `beforeAll`, while `--replay-seed` specifies the 16-digit hexadecimal seed of the target test directly and runs it only once. Even with `repeats: 99`, the other 99 runs are skipped, so you can add `console.log` calls or debugger breakpoints and follow the behavior of just that one case.

### Minimizing the Failing Input with `--shrink`

A randomly generated failing input contains many elements unrelated to the cause of the bug. If you append `--shrink` to the replay command, Vitest reruns the test automatically while removing random values or making them smaller toward `0`, and searches for the smallest input that causes the same kind of error on the same line.

```bash
npx vitest run src/batch.test.ts -t '^keeps every batch non-empty and preserves order$' \
  --seed 122722062159589 --replay-seed c50fdd93e74f6759 --shrink
```

When I ran it locally, 65 random values were shrunk to 3 in 23ms, as shown below.

```text
 RUN  v5.2.0-beta.2
      Replaying seed "c50fdd93e74f6759"
      Shrinking each failed test for up to 10.00s

 FAIL  src/batch.test.ts > keeps every batch non-empty and preserves order
AssertionError: expected false to be true // Object.is equality
...
     Shrunk  from 65 to 3 random values in 214 tries (23ms)
       Keep  examples: [{ sizes: [101] }]
     Replay  vitest run src/batch.test.ts -t '^keeps every batch non-empty and preserves order$' --shrink --seed 122722062159589 --replay-seed c50fdd93e74f6759:AQEAAwKr1arVAozVqtUK
```

The `examples: [{ sizes: [101] }]` on the `Keep` line shows that the test fails with nothing more than "a single first element that exceeds the limit `100` by exactly 1". Of the original 65 random values, every value unrelated to the bug has been removed.

<details>
<summary>Choosing between random.many and random.span for more precise shrinking</summary>

Vitest's shrinking records the random values consumed during a test as a single sequence of numbers (a tape), then removes numbers from it or moves them closer to `0` to find the smallest failing case. That is why telling Vitest "where one unit of an array or object starts and ends" with `random.many` and `random.span` makes a big difference in how well it shrinks.

**1. For variable-length arrays, use `random.many` instead of `random.int` plus a loop**

```ts
// Only the last elements can be removed
const length = random.int(0, 10)
const sizes = Array.from({ length }, () => random.int(1, 150))

// Elements at any position can be removed
const sizes = random.many('sizes', () => random.int(1, 150))
```

For example, if a test fails because of the trailing `101` in `[40, 20, 101]`, the version that decides `length` first removes the trailing `101` whenever `length` decreases, so it cannot remove the unnecessary `40` and `20` in front. `random.many` records a boundary for each element, so it can remove the unnecessary elements in the middle and narrow the input down to `[101]`.

html> vitest-shrink-many

**2. Wrap objects built from multiple random values in `random.span`**

```ts
import type { RandomSource } from 'vitest'

// No grouping: removing a single value shifts the meaning of the values after it
function createUser(random: RandomSource) {
  return {
    name: random.pick(['Alice', 'Bob', 'Carol']),
    age: random.int(18, 99),
  }
}

// Can be removed or simplified one object at a time
function createUserWithSpan(random: RandomSource) {
  return random.span('user', () => ({
    name: random.pick(['Alice', 'Bob', 'Carol']),
    age: random.int(18, 99),
  }))
}
```

Without `span`, the random values on the tape are consumed one by one from the start, so removing just the value used for `name` shifts every later value one position to the left. As a result, the value that was supposed to decide `age` is used to choose `name`, and even the following users are rewritten with completely different values, so the failure no longer reproduces. If you wrap the object in `random.span`, a whole user is removed at once, so later values do not shift, and because the span has a label, the `Keep` line can show it in the human-readable `examples` format.

html> vitest-shrink-span

</details>

Also note that shrinking runs the same test repeatedly, so for tests that write to an external database or files, you need to restore the initial state on each run or set `shrink: false` on that test.

### Pinning Regression Tests with `examples` and `seeds`

First, fix line 7 of `src/batch.ts` by adding a check for whether `current` is empty.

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

Next, to keep this boundary case from regressing, paste the `examples: [{ sizes: [101] }]` shown on the `Keep` line of the shrinking output into the test options in `src/batch.test.ts`.

```ts:src/batch.test.ts {6}
import { expect, test } from 'vitest'
import { batchPayloads } from './batch.js'

test('keeps every batch non-empty and preserves order', {
  repeats: 99,
  examples: [{ sizes: [101] }],
}, ({ random }) => {
  const sizes = random.many('sizes', () => random.int(1, 150))
  const batches = batchPayloads(sizes, 100)

  expect(batches.flat()).toEqual(sizes)
  expect(batches.every(batch => batch.length > 0)).toBe(true)
})
```

Now the `{ sizes: [101] }` case runs every time, regardless of the random values.

```text
 ✓ src/batch.test.ts (1 test) 9ms
   ✓ keeps every batch non-empty and preserves order 8ms (repeat x100)
```

There are two options for pinning regression cases: `examples` and `seeds`. Each entry in either option adds one run before the iterations from `repeats`.

- `examples`: specify values by the labels of the outer `random.many` / `random.span` calls. They are human-readable and unlikely to break when you change the test code a little
- `seeds`: specify a 16-digit hexadecimal seed as printed by Vitest, or a `<seed>:<tape>` value from the `Keep` line. They are not human-readable, but they can also pin random values without labels (such as the start time of `fakeTimers`, described later)

The `Keep` line shows `examples` when the values can be expressed with labels and `seeds` when they cannot, so in most cases you can simply paste what is shown.

### Finding the Cause of Non-Reproducible Failures with Divergence Detection

When a test with `repeats` or `seeds` fails, Vitest automatically replays the same seed once more to check that the failure reproduces. If this automatic replay passes (that is, something other than the seed changed the result), the report gets a `Reproduced` line with hints for narrowing down the cause.

Let's look at two typical patterns. The first is "leaked state", where a module-level cache is uninitialized only on the first call.

```ts:src/tax.ts
let cachedTaxRate: number | undefined

export function applyTax(price: number): number {
  // Bug: the cache is uninitialized on the first call, so the rate is 0%
  const rate = cachedTaxRate ?? 0
  cachedTaxRate ??= 0.1
  return Math.round(price * (1 + rate))
}
```

The second is when a variable outside the test (or an async race, for example) changes which random methods are called on each run.

```ts:src/divergence.test.ts
import { expect, test } from 'vitest'
import { applyTax } from './tax.js'

test('leaked state: price with tax exceeds the original price', { repeats: 9 }, ({ random }) => {
  const price = random.int(100, 10_000)
  expect(applyTax(price)).toBeGreaterThan(price)
})

let toggle = false

test('random call order differs between replays', { repeats: 9 }, ({ random }) => {
  toggle = !toggle
  const a = toggle ? random.int(1, 10) : random.float(0, 1)
  const b = random.int(1, 100)
  expect(a + b).toBeLessThan(50)
})
```

Running this with `--seed demo-seed-1` produces different diagnostics for the two tests.

```text
 FAIL  src/divergence.test.ts > leaked state: price with tax exceeds the original price
AssertionError: expected 739 to be greater than 739
...
     Failed  1 of 10 runs
 Reproduced  no, the replay passed, so the test depends on more than its seed
             └── the failed run and the replay read the same random values
     Replay  vitest run src/divergence.test.ts -t '^leaked state: price with tax exceeds the original price$' --seed demo-seed-1 --replay-seed 0a672557c0ae2a6c

 FAIL  src/divergence.test.ts > random call order differs between replays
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

The first test shows `the failed run and the replay read the same random values`. Since the generated random values match, you know to suspect state outside the seed, such as module variables, caches, the real clock, or I/O.

In the second test, the random calls themselves differed, so Vitest ran a second replay to compare them and pinpointed, with line and column numbers, that "the first random call branched into `random.float(0, 1)` and `random.int(1, 10)`". This output helps when investigating tests whose random consumption order fluctuates because of async races and similar issues.

## Controlling Randomness in Product Code with `fakeRandom`

Real product code often calls `Math.random()` or `randomUUID()` from `node:crypto` directly.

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

Let's test this function with `fakeRandom: true` in the test options. Without changing the product code, this ties the built-in random functions during the test to that test's seed.

```ts:src/session.test.ts {6,17}
import { expect, test } from 'vitest'
import { createSessionToken } from './session.js'

test('Math.random and randomUUID are derived deterministically from the seed', {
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

test('returns the same session ID and jitter for the same run seed', {
  fakeRandom: true,
}, () => {
  const token = createSessionToken()
  console.log('generated token:', token)
  expect(token.id).toBeTruthy()
})
```

If you run it twice with the same seed, the `console.log` output shows that both `randomUUID` and `Math.random()` return exactly the same values both times.

```text
stdout | src/session.test.ts > returns the same session ID and jitter for the same run seed
generated token: { id: '4527de8e-49f1-4822-a71b-ff996b6826c4', jitterMs: 750 }
```

`fakeRandom` replaces the following functions.

- `Math.random`, `crypto.getRandomValues`, and `crypto.randomUUID`
- From Node.js `node:crypto`: `randomBytes`, `randomFill`, `randomFillSync`, `randomInt`, and `randomUUID`

In places where you cannot write test options, such as `beforeAll`, call `vi.useFakeRandom()` and `vi.useRealRandom()` manually. If you want to cover libraries like `lodash` that keep a reference to `Math.random` when the module is loaded, set `fakeRandom: { enableGlobally: true }` in `vitest.config.ts`, and the functions are replaced before the setup files and test files are loaded.

On the other hand, `fakeRandom` has some limitations by design.

- Libraries such as `nanoid` and `uuid` that pool random bytes internally and reuse them consume bytes left over from previous tests, so tests are not independent of each other
- Cryptographic keys and signatures generated by OpenSSL through `node:crypto` or `crypto.subtle`, and random values in other workers, child processes, or `iframe`s, are not replaced
- On Node.js 22 and in browser mode, using `fakeRandom` / `vi.useFakeRandom()` in concurrent tests (`test.concurrent`) throws an error

## Features for Deterministic Simulation Testing

Seeded Tests in Vitest 5.2 go beyond one-off randomized tests and include features aimed at Deterministic Simulation Testing. Deterministic simulation testing replaces every source of nondeterminism, such as network latency, failures, reordering, and the passage of time, with a virtual environment controlled entirely by a seed. It runs many scenarios quickly and reproduces any failure with the same seed. It is useful for verifying queues with retries, rate limiters, and code that depends on dates and timeouts.

### Isolating Random Sources per Part with `random.fork()`

If you read values sequentially from a single `context.random`, adding one random call in the middle of a test changes every value generated after it. This can make a bug you were reproducing disappear just because you edited the test slightly while investigating a failed seed.

`random.fork(label)` lets you branch an independent random sequence from the parent seed and the label. In the following example, user data and order data each get their own fork.

```ts:src/simulation.test.ts {4-5}
import { expect, test } from 'vitest'

test('keeps user and order random sources independent', ({ random }) => {
  const users = random.fork('users')
  const orders = random.fork('orders')

  // Adding new random calls on users does not change the values from orders
  const userAge = users.int(18, 99)
  const orderAmount = orders.int(100, 10_000)

  expect(userAge).toBeGreaterThanOrEqual(18)
  expect(orderAmount).toBeGreaterThanOrEqual(100)
})
```

With this split, adding calls such as `users.pick(...)` or `users.uuid()` later does not change the value returned by `orders.int(100, 10_000)`. Even in tests that involve multiple processes, changing one part no longer breaks reproducibility in the others. (Calling `fork` twice with the same label on the same source throws an error to prevent duplicates.)

### Detecting Unreached Branches with `expect.sometimes()`

Even when iterating over many seeds, you can overlook cases where "a rare failure branch never occurred in 100 runs, and the test passed anyway". With [`expect.sometimes(condition, label)`](https://main.vitest.dev/api/expect#expect-sometimes), the test fails with `NeverReachedError` only if `condition` was never `true` across all iterations. (The feature is inspired by [Antithesis's Sometimes assertions](https://antithesis.com/docs/best_practices/sometimes_assertions/) and QuickCheck's `cover`.)

```ts:src/simulation.test.ts {4-5}
import { expect, test } from 'vitest'

test('detects unreached branches with expect.sometimes', { repeats: 19 }, ({ random }) => {
  const dropped = random.bool(0.001)
  expect.sometimes(dropped, 'packet dropped')
})
```

With a probability of `0.001` and only 20 runs, Vitest detects in most cases that the branch was never reached, as shown below. If you raise the probability to `0.2` and run with `repeats: 99`, the branch is reached and the test passes.

```text
 FAIL  src/simulation.test.ts > detects unreached branches with expect.sometimes
NeverReachedError: expect.sometimes() was never true for "packet dropped" in 20 runs
 ❯ src/simulation.test.ts:17:10
```

Note that the never-reached check of `expect.sometimes()` is skipped for tests without `repeats` and for single replays with `--replay-seed`.

### Finding Date-Dependent Bugs with a `now` Range in `fakeTimers`

The `fakeTimers` test option added in Vitest 5.2 automatically starts and restores fake timers for each test. If you also pass a `{ min, max }` range to `now`, Vitest picks the start time from the test's seed on each run and favors boundary times such as the first and last days of a month, midnight (when the date changes), and the last millisecond of a day.

The following example uses 100 iterations and shrinking to detect a bug in a function that is meant to "return next month's billing date" by calling `setUTCMonth(month + 1)`.

```ts:src/simulation.test.ts {10-14}
import { expect, test } from 'vitest'

function nextBillingDate(base = new Date()): Date {
  const next = new Date(base)
  next.setUTCMonth(next.getUTCMonth() + 1)
  return next
}

test('detects a month-end rollover bug with a fakeTimers now range', {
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

When you run it, Vitest reports January 30, 2024 as the minimal start time: adding one month gives February 30, which does not exist, so the date rolls over into March.

```text
 FAIL  src/simulation.test.ts > detects a month-end rollover bug with a fakeTimers now range
AssertionError: expected 2 to be 1 // Object.is equality
...
     Failed  2 of 100 runs
     Shrunk  to smaller random values in 112 tries (19ms)
     Values  fakeTimers.now → 2024-01-30T00:00:00.000Z
       Keep  seeds: ['df0d1ad02ea0a7a4:AQECDnZpdGVzdDpnbG9iYWxzDHZpdGVzdDpjbG9jawgGAAAAAAD0ve_7Dg']
```

Because `fakeTimers.now` has no label, the `Keep` line shows `seeds` in the `<seed>:<tape>` format, with the shrunk random sequence (tape) after the colon, instead of `examples`. For code that awaits timers asynchronously, you can also combine this with `fakeTimers: { tickMode: 'nextTimerAsync' }`.

## How Seeded Tests Compare to `fast-check`

Generating random inputs and minimizing them by shrinking is also the specialty of property-based testing libraries such as [fast-check](/blog/fast-check-property-based-testing).

If you want to "quickly add random inputs and boundary checks to your everyday Vitest tests" or "reproduce and debug with a seed, including `Math.random()`, `Date`, and timers in product code", Seeded Tests in Vitest 5.2, which are built into the test runner, are a natural choice. On the other hand, if you want to compose complex domain-specific data structures declaratively, or write full-fledged property-based tests or state machine tests on a stable API, `fast-check` has the edge.

## Summary

- Seeded Tests, an experimental feature in Vitest 5.2, use the `seed` option to manage four random sources together: `context.random`, `fakeRandom`, the `now` range of `fakeTimers`, and `sequence.shuffle`
- `context.random` generates random values, and combined with `repeats`, it detects boundary bugs across many patterns automatically
- When a test fails, the `--replay-seed` command printed in the report reruns only that case, and adding `--shrink` narrows it down to the smallest failing input while keeping the structure defined by `many` / `span`
- Reproduced failures can be pinned in the test options as `examples` or `seeds` and become regression tests
- When the automatic replay does not reproduce a failure, divergence detection tells you whether the cause is leaked state or a branch in the call order
- `Math.random()` and `node:crypto` in product code become deterministic with `fakeRandom: true`, and by combining `random.fork()`, `expect.sometimes()`, and a `now` range in `fakeTimers`, you can write simulation tests with Vitest alone

## References

- [Seeded Tests | Guide | Vitest (main)](https://main.vitest.dev/guide/seeded-tests/)
- [Random API | Vitest (main)](https://main.vitest.dev/api/random)
