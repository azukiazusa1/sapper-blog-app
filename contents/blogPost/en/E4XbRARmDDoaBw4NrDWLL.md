---
id: E4XbRARmDDoaBw4NrDWLL
title: "Understanding Async Solid in SolidJS 2.0"
slug: "solidjs-2-async-solid"
about: "Async fetching scatters loading flags and race guards across components. SolidJS 2.0's Async Solid moves async work into the reactive graph and holds the previous UI during updates. This article explains how it works and its main APIs, with demos."
createdAt: "2026-12-10T20:16+09:00"
updatedAt: "2026-12-10T20:16+09:00"
tags: ["SolidJS"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/6JDxbdL5RIb2BQzUapa3DM/be78b85d2cec1200e85fbfc380d29aef/oroshi-soba_24164-768x630.png"
  title: "おろしそばのイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "In Solid 2.0, once data has been displayed, what happens by default when an input signal changes, and what do you combine with it so that only the clicked tab moves its selected state immediately?"
      answers:
        - text: "The UI automatically falls back to the `<Loading>` fallback, and `isPending` reads ahead the tab's selected state"
          correct: false
          explanation: "`<Loading>` only covers the initial load; by default it does not go back to its fallback on later updates. Also, reading ahead to the incoming value is the job of `latest`, not `isPending`."
        - text: "The previous screen is held (Hold) while the fetch runs in the background, and the tab's selected state reads the newest value with `latest`"
          correct: true
          explanation: "As explained in the article, updates hold the previous screen by default, and you use `latest` when only the UI control the user interacted with should reflect the incoming value."
        - text: "Wrapping the update in `startTransition` keeps the previous screen, and `createResource`'s state flags tell you whether an update is in progress"
          correct: false
          explanation: "Solid 2.0 removed `startTransition` and `createResource`; Hold is enabled by default for ordinary signal updates."
        - text: "Apply `createDeferred` to the tab buttons so their selected state moves first, and let the content area wait in an `<Errored>` boundary"
          correct: false
          explanation: "`createDeferred` is for taking a slow data source out of the Hold, and `<Errored>` handles errors, not loading."
    - question: "When doing an optimistic update with `createOptimisticStore` and `action`, what happens if the save request to the server fails?"
      answers:
        - text: "The optimistically shown item stays on screen unless you manually restore a snapshot taken before saving"
          correct: false
          explanation: "Optimistic writes in Solid 2.0 are temporary changes that never touch the confirmed data itself. They are discarded automatically when the action completes, so no manual rollback is needed."
        - text: "The nearest `<Errored>` boundary automatically switches to its error fallback and replaces the entire list"
          correct: false
          explanation: "A failed `action` only rejects the returned Promise; the error never reaches `<Errored>`. Use `.catch()` or `try / catch` to show the error."
        - text: "The optimistic change is not discarded until you call `refresh`, so the temporary display remains"
          correct: false
          explanation: "Optimistic changes are discarded automatically when the `action` completes, whether it succeeds or fails. `refresh` is called after a success to reconcile with the confirmed data."
        - text: "When the action completes, the temporary optimistic change is discarded automatically and the screen returns to the confirmed data"
          correct: true
          explanation: "As the hands-on demo in the article shows, a failure automatically removes the optimistic change and the added row disappears, returning to the original state without any rollback code."

published: true
---

Code that fetches and updates data from an API on the frontend tends to get more complicated than you expect. Loading flags, `undefined` checks for data that hasn't arrived yet, guards against race conditions, rolling back optimistic updates that failed: code that deals with async work easily ends up scattered across components, and the UI's state transitions become hard to follow.

[Solid 2.0](https://www.solidjs.com/blog/solid-2-0-the-long-hold), whose stable release shipped on November 16, 2026, introduces "Async Solid", which builds async work into the reactive graph. It treats anything that returns a Promise just like an ordinary reactive value, and lets the framework consistently manage loading states, keeping the screen in place during updates, and optimistic updates.

The React team is tackling the same problem under a design direction called [Async React](https://github.com/reactwg/async-react), combining `Suspense`, `useTransition`, and other features so that the framework takes over loading states and race-condition handling. Both share the goal of reducing the async control code developers write by hand, yet they arrive at different designs because their foundations differ.

This article walks through how async reactivity works on the client side in Solid 2.0.

## Async built into the reactive graph, and Hold

In the [Solid 2.0 RC announcement](https://github.com/solidjs/solid/discussions/2995), SolidJS creator Ryan Carniato looks back and observes that frameworks have so far treated async as something that happens to the synchronous core from the outside. When async is treated as an external event, awaiting inside a component causes waterfalls where children's fetches are delayed in a chain, and it becomes hard to decouple where data is fetched from where the loading UI is shown.

Signal-based frameworks already maintain a dependency network (the reactive graph) that tracks which derived computations and DOM nodes need to update when a piece of state changes. Up to Solid 1.x, this graph handled synchronous computations only, so every API call meant managing `loading` flags, `error` states, and `undefined` checks outside the graph.

html> solid-2-reactive-graph-before

Solid 2.0 changes this structure by making the reactive graph itself async-aware. For example, the function you pass to `createMemo`, which computes a derived value from other state, can now return a `Promise`, and reading the value gives you the resolved result.

```tsx
function UserProfile(props: { id: string }) {
  // fetchUser returns Promise<User>, but user() can be read as a User
  const user = createMemo(() => fetchUser(props.id));

  return <p>{user().name}</p>;
}
```

html> solid-2-reactive-graph

This brings the following benefits:

- You no longer need `await` or `undefined` checks when reading a value; you can treat it directly as the resolved value `T`
- Refetching when a dependency changes, and guarding against races, can be left to the reactive graph

Under the hood, when something downstream reads a value that hasn't resolved yet, a `NotReadyError` is thrown internally; the reactive graph catches it and re-evaluates once the value resolves.

What makes this work is Solid's execution model, in which component functions run only once. JSX props compile to lazy getters that are evaluated where the value is used, so even if you create a `createMemo` in the parent and pass it to a child as `product={product()}`, nothing waits until the leaf expression that actually reads `props.product.name` is reached. This makes it natural to place data fetching high in the tree so requests start early, while placing loading boundaries low around the smallest possible area.

On top of that, as long as a child doesn't depend on the parent's async value, parent and child can start their requests in parallel even when nested.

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

In this example, the only thing waiting on `fetchProduct` is the `<h1>` expression that reads `product().name`. The child `Reviews` can start `fetchReviews` in parallel without waiting for `fetchProduct` to finish. Requests only become sequential when the child depends on the parent's response itself, such as `product().brandId`.

### The Hold model: keeping the previous screen during updates

At the heart of how Solid 2.0 handles async data is a concept called Hold. Hold means deferring state updates until the async work completes, keeping the current screen as is in the meantime. As described in [Async reactivity in the official docs](https://docs.solidjs.com/concepts/async-reactivity), the initial load and subsequent updates are clearly distinguished.

1. Initial load: there is no committed value to show yet, so the nearest `<Loading>` boundary displays its `fallback`
2. Committed: once the `Promise` resolves, the content is displayed
3. Hold in progress: when a signal it depends on is updated after the first commit, it doesn't go back to the `<Loading>` fallback; the old screen stays visible while the new value is fetched in the background
4. Commit all at once: once every async computation that depends on the change has resolved, the whole screen switches from the old values to the new ones in one go

html> solid-2-async-hold

:::info
React's [`useTransition`](https://react.dev/reference/react/useTransition) can also keep the previous screen while an update proceeds in the background, but it's opt-in: you explicitly wrap only the updates you want to hold in `startTransition` (or Async React's `action` prop). Solid 2.0 picks the opposite default: it automatically holds every signal update, making `startTransition` itself unnecessary.
:::

Holding the old screen during updates prevents tearing, where part of the page switches to new data while the rest stays stale, as well as spinners flickering every time you switch tabs. On the other hand, because holding happens automatically, it's easy to end up with a screen that seems not to react at all when clicked. That's the trade-off.

:::info
When attribution (cause tracking) is enabled in a Solid 2.0 development build, it can detect held updates with no on-screen feedback at all as `[SILENT_HOLD]` (info at 100ms and a warning at 200ms by default), and cases where an in-progress indicator is shown but the time from the last input to the commit drags on as `[LONG_HOLD]` (info at 500ms and a warning at 1000ms by default). You enable attribution by calling `attribution.enable()`, imported from `solid-js/attribution`.
:::

## Async reads

From here on, let's look at how the main Async Solid APIs actually behave.

### Treating async values as synchronous values with `createMemo`

The following code fetches product information whenever `props.id` changes, and shows the `<Loading>` fallback only during the initial load.

```tsx {12}
import { Loading, createMemo } from "solid-js";

type Product = { name: string; description: string; price: number };

async function fetchProduct(id: string): Promise<Product> {
  const res = await fetch(`/api/products/${id}`);
  return res.json();
}

function ProductDetail(props: { id: string }) {
  // Returns Promise<Product>, but product() is typed as Product
  const product = createMemo(() => fetchProduct(props.id));

  return (
    <Loading fallback={<p>Loading product...</p>}>
      <article>
        <h1>{product().name}</h1>
        <p>{product().description}</p>
      </article>
    </Loading>
  );
}
```

`fetchProduct(props.id)` inside `createMemo` returns a `Promise<Product>`, but the return value of `product()` can be treated as the resolved `Product`. That's why the JSX can read `product().name` as if it were a synchronous value, without any `await` or `undefined` checks.

Keep in mind that Solid's dependency tracking only happens while code runs synchronously. Synchronous execution ends as soon as the first `await` is reached, so signals read after an `await` are not tracked.

```ts
const [id, setId] = createSignal("1");
const [permissions, setPermissions] = createSignal<string[]>(["read"]);

// NG: permissions() comes after await, so changing permissions doesn't recompute
const profile = createMemo(async () => {
  const user = await fetchUser(id());
  return { user, canEdit: permissions().includes("edit") };
});

// OK: read every reactive value before the first await
const profile = createMemo(async () => {
  const userId = id();
  const canEdit = permissions().includes("edit");
  const user = await fetchUser(userId);
  return { user, canEdit };
});
```

Likewise, if you want to actually cancel an old request once a new run makes it unnecessary, you need to register an `AbortController` with `onCleanup` before the first `await`.

```ts
const results = createMemo(async () => {
  const q = query(); // Read reactive inputs before the first await
  const controller = new AbortController();
  onCleanup(() => controller.abort());

  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
    signal: controller.signal,
  });
  return res.json();
});
```

### Scoping the initial-load fallback with `<Loading>`

`<Loading>` is the component that replaces Solid 1.x's `<Suspense>`. When an unresolved async value is read inside it (that is, when a `NotReadyError` is thrown internally), the nearest `<Loading>` catches it and shows its `fallback` until the initial values are ready.

Wrap only the areas you want to replace with skeletons in their own `<Loading>`, like this:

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

### Four APIs for controlling what users see during updates

Once data has been displayed, changing an input signal leaves the previous screen in place by default thanks to the Hold model. What to show users during an update is controlled with the following four APIs, depending on the design of the screen.

- `isPending`
- `latest`
- `<Loading on={...}>`
- `createDeferred`

#### `isPending`: asking whether an update is in progress

`isPending(fn)` returns `true` while the expression or signal passed to it is waiting for a new async result to arrive. Use it, for example, when you want to change the style of just the area being updated instead of switching the whole screen to a loading state.

```tsx
const [query, setQuery] = createSignal("");
const results = createMemo(() => searchProducts(query()));

<ul class={{ stale: isPending(results) }}>
  <For each={results()}>{(product) => <li>{product.name}</li>}</For>
</ul>;
```

`isPending` works not only on the async memo itself but also on the input signal that triggered the update (`isPending(query)`). Because the write to the upstream signal is itself held until everything resolves, the parent can detect the pending state even when the `fetch` happens inside a child.

#### `latest`: reading ahead to the new input value during a Hold

During a Hold, input signals also keep their old values, so clicking a tab, for example, won't move the tab's selected state until the request completes. `latest(fn)` is for cases like this, where the UI the user interacted with should update without waiting for the request. It returns the newest incoming value even during a Hold, so you can move just the tab's selected state to the new item right away.

The standard pattern is to use `latest` for the UI control being operated, and combine normal reads with `isPending` for the content area.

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

With this, only the tab's selected state moves to the new item right after the click, while the content area keeps its previous contents and switches over once the data arrives.

The following demo switches tabs using `latest` and `isPending` together. Notice how the selected state moves first the instant a tab is clicked, while the content area below doesn't go back to `<Loading>` and keeps its previous state.

!v(https://videos.ctfassets.net/in6v9lxmm5c8/6CBmN1zcNywJA9FKf9xkjr/fe0f71b3388cf84c53be5f38a786a789/solidjs-2-async-solid-1.mp4 660x390)

#### `<Loading on={...}>`: showing the fallback again when the target changes

Once a `<Loading>` has shown its content, it doesn't show the fallback on later updates. If you pass an expression to the `on` prop, then whenever a value that expression reads changes, the `fallback` is shown again as long as there is still unresolved async work inside the boundary.

```tsx
<Loading on={accountId()} fallback={<AccountSkeleton />}>
  <AccountPanel id={accountId()} />
</Loading>
```

Note that if the same async data is also read outside the `<Loading on={...}>`, the outside read keeps holding the update and the fallback never appears (in development mode, `LOADING_ON_OUTSIDE_HOLD` is reported).

#### `createDeferred`: detaching only the slow panel from the Hold

If a dashboard contains a single extremely slow panel, the default Hold makes even the fast panels wait for the slow one to finish. For an independent panel like that, use `createDeferred` instead of `createMemo`.

`createDeferred` is an API for declaring, at the point where data is fetched, that this refetch should not make other updates wait. It falls back to `<Loading>` only the first time; after that, it catches up later, after the other panels have already switched.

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

### Catching errors and recovering automatically with `<Errored>`

When async work rejects, the `<Errored>` boundary, which replaces `<ErrorBoundary>`, catches the error. Once an error is caught, the `fallback` is shown in place of the children. If you make `fallback` a function, it receives `error()` for reading the caught error and `reset` for retrying.

```tsx
<Errored
  fallback={(error, reset) => (
    <section role="alert">
      <p>{String(error())}</p>
      <button type="button" onClick={reset}>
        Retry
      </button>
    </section>
  )}
>
  <Loading fallback={<p>Loading...</p>}>
    <ProductDetail id={productId()} />
  </Loading>
</Errored>
```

What sets `<Errored>` apart is that errors, like `<Loading>`, are treated as just another state in the graph. Even after an error, if the upstream `productId` changes or a `refresh` succeeds, the original content comes back automatically without calling `reset`. And `reset` itself doesn't forcibly remount the component tree; it re-runs the failed upstream data source.

In the next demo, after selecting the `Error` tab whose request fails, we switch to the `Backend` tab without pressing the "Retry" button.

!v(https://videos.ctfassets.net/in6v9lxmm5c8/456tbXP3RhxM85lhFqy8Im/cdb07649117288c932093eedb796abe2/solidjs-2-async-solid-2.mp4 660x390)

On failure, the UI switches to the `<Errored>` fallback, and once another tab is selected and the upstream signal changes, it recovers automatically without calling `reset`.

## Writes and optimistic updates: `action`, `createOptimisticStore`, and `refresh`

For reads, changing an input signal is enough for the reactive graph to refetch automatically, but writes such as creating, updating, and deleting data are a different story. State updates span both sides of the server round-trip: you update the UI tentatively right after the click, reconcile with the confirmed data once the server responds, and roll back to the original state if it fails.

As explained in [the second Async Solid article (Write Sync, Run Async)](https://www.solidjs.com/blog/async-solid-write-sync-run-async), Solid 2.0 is designed so that your usual code for updating local state can be used as an optimistic update as is. In Solid 2.0, you write mutations by combining these three:

- `createOptimistic` / `createOptimisticStore`: holds a fetch function for the confirmed data plus an initial value, and immediately displays writes inside an `action` as tentative changes
- `action`: runs a generator function as a single transaction, tying together the optimistic update, the server request, and the refetch
- `refresh`: re-runs a source whose inputs haven't changed and reconciles it with the confirmed data

Code that adds a task looks like this:

```ts
import { action, createOptimisticStore, createSignal, refresh } from "solid-js";

type Task = { id: string; title: string; done: boolean; pending?: boolean };

async function createTask(projectId: string, task: Task): Promise<void> {
  const res = await fetch(`/api/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify(task),
  });
  if (!res.ok) throw new Error("Failed to save the task");
}

const [tasks, setTasks] = createOptimisticStore<Task[]>(
  () => fetchTasks(projectId()),
  [],
);

const addTask = action(function* (title: string) {
  const newTask: Task = { id: crypto.randomUUID(), title, done: false };
  // 1. Reflect it on screen immediately as a tentative change
  setTasks((list) => {
    list.push({ ...newTask, pending: true });
  });
  // 2. Wait for the Promise with yield and resume inside the transaction
  yield createTask(projectId(), newTask);
  // 3. Refetch the latest server state to reconcile
  refresh(tasks);
});

const [saveError, setSaveError] = createSignal<string | null>(null);

// Called from an event handler such as a form submission
function handleAddTask(title: string) {
  setSaveError(null);
  // Calling an action returns a Promise, so handle failures at the call site
  addTask(title).catch((err) => {
    setSaveError(err instanceof Error ? err.message : String(err));
  });
}
```

Writes made through `setTasks` don't modify the original confirmed data directly; they're treated as temporary, tentative changes. When the `action` completes, the tentative changes are removed automatically, whether it succeeded or failed. That means you don't have to write any rollback code even if the request fails. On success, `refresh(tasks)` fetches the latest list from the server and updates only what differs: if the tentative change matches the server result, the update is as small as `pending: true` going away, and only the parts that disagree are automatically replaced with the server's confirmed values.

In the next demo, we add a task that saves successfully, followed by one that fails to save. Pay attention to the dashed styling right after adding, and to what happens the moment the save fails.

!v(https://videos.ctfassets.net/in6v9lxmm5c8/6yeUw4L8QZajFVhitvAOtz/cd08cac0e46fad72685696a6e715b0ba/solidjs-2-async-solid-3.mp4 660x440)

Both entries appear in the list with a "Saving..." label right after submission; the successful row switches to its confirmed state, and the failed row is removed automatically without any rollback code.

<details>
<summary>Why generators (<code>function*</code>) instead of <code>async/await</code>?</summary>

Passing `function*` and `yield` to `action` may look unfamiliar at first. [The second Async Solid article](https://www.solidjs.com/blog/async-solid-write-sync-run-async) and the [`action` reference](https://docs.solidjs.com/reference/solid-js/lifecycle-actions/action) explain the reason: today's JavaScript has no mechanism for preserving execution context across an `await`. Until AsyncContext, which is being discussed at TC39, is widely available in browsers, code that follows a plain `await` runs outside the transaction.

With a generator, the runtime can wait for the yielded Promise to resolve, restore the transaction context, and then resume the next step. Note that with `const saved = yield ...`, TypeScript can't infer the type of `saved`, so it ends up as `any`. If you want to receive the API's return value with a proper type, use an `async function*`, `await` the call, and then put a bare `yield;` on the next line to re-enter the transaction.

```ts {6}
const addTask = action(async function* (title: string) {
  setTasks((list) => {
    list.push({ id: tempId, title, done: false, pending: true });
  });
  const saved = await api.createTask(title); // Receive a typed result
  yield; // Re-enter the transaction before any further writes
  refresh(tasks);
  return saved;
});
```

</details>

### `affects`: no optimistic prediction

When you'd rather not predict the outcome of a write in advance (for example, when displaying an amount recalculated on the server), use [`affects(target, key?)`](https://docs.solidjs.com/reference/solid-js/lifecycle-actions/affects) instead of an optimistic update. By declaring the target property inside an `action`, you can make `isPending` return `true` without rewriting the value.

```tsx
import { action, affects, isPending, refresh } from "solid-js";

const setQuantity = action(function* (id: string, quantity: number) {
  const item = items.find((item) => item.id === id);
  if (item) affects(item, "quantity");
  yield api.setQuantity(id, quantity);
  refresh(items);
});

// On the UI side, you can show an updating state while keeping the original value
<span class={{ stale: isPending(() => item.quantity) }}>{item.quantity}</span>;
```

### Handling errors when an `action` fails

Errors that aren't caught inside an `action` never reach an `<Errored>` boundary. Calling an `action` returns a Promise, so if you want to show a failure on screen from an event handler, either handle it with `try / catch` inside the generator, or write to an error signal from a `.catch()` at the call site, like `handleAddTask` above. If you call it without `.catch()`, a failed save shows nothing on screen and turns into an unhandled Promise rejection.

## Summary

- Async Solid in Solid 2.0 lets `createMemo` and store compute functions return a `Promise` and treats the result as a resolved value
- Because JSX props are evaluated as lazy getters, you can start fetching early in the parent (Fetch High) and wrap only the smallest area of the children in `<Loading>` (Block Low)
- Only the initial load shows the `<Loading>` fallback; for later updates, the Hold model keeps the old screen by default. To change this behavior, control the updating UI with four APIs: `isPending`, `latest`, `<Loading on={key()}>`, and `createDeferred`
- Writes combine `createOptimistic` / `createOptimisticStore`, the generator-based `action(function* ...)`, and `refresh`. Because tentative changes are discarded automatically, you get optimistic updates without writing rollback code

## References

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
