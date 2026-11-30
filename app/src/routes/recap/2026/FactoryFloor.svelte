<script lang="ts">
  import { onDestroy } from "svelte";
  import { fly } from "svelte/transition";
  import { m } from "$paraglide/messages";
  import { localizeHref } from "$paraglide/runtime";
  import { distribute, recap2026 } from "./Data2026";

  interface Props {
    completeImmediately?: boolean;
    prefersReducedMotion?: boolean;
    onHighlights: () => void;
  }

  let {
    completeImmediately = false,
    prefersReducedMotion = false,
    onHighlights,
  }: Props = $props();

  const topTag = recap2026.topTags[0] ?? { name: "AI", count: 0 };
  const jobCount = recap2026.factoryJobs.length;
  const articleChunks = distribute(recap2026.totalPosts, jobCount);
  const shortsChunks = distribute(recap2026.placeholders.shortsCount, jobCount);
  const tagChunks = distribute(topTag.count, jobCount);

  type BoardCard = {
    boardId: string;
    title: string;
    href: string;
    tag: string;
    lane: number;
    merged: boolean;
    articleChunk: number;
    shortsChunk: number;
    tagChunk: number;
  };

  type LogEntry = { id: number; text: string };

  function buildCards(done: boolean): BoardCard[] {
    return recap2026.factoryJobs.map((job, index) => ({
      boardId: job.boardId,
      title: job.title,
      href: job.href,
      tag: job.tag,
      lane: done ? 3 : -1,
      merged: done,
      articleChunk: articleChunks[index] ?? 0,
      shortsChunk: shortsChunks[index] ?? 0,
      tagChunk: tagChunks[index] ?? 0,
    }));
  }

  let logSeq = 1;
  let cards = $state<BoardCard[]>(buildCards(false));
  let articleCount = $state(0);
  let shortsCount = $state(0);
  let tagCount = $state(0);
  let logs = $state<LogEntry[]>([]);
  let liveMessage = $state("");
  let status = $state<"idle" | "running" | "done">("idle");
  let booted = false;

  let timer: ReturnType<typeof setTimeout> | undefined;

  const lanes = $derived([
    { index: 0, label: m.recap2026LaneResearch() },
    { index: 1, label: m.recap2026LaneWrite() },
    { index: 2, label: m.recap2026LaneReview() },
    { index: 3, label: m.recap2026LanePublish() },
  ]);

  const motionDuration = $derived(prefersReducedMotion ? 0 : 220);

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  onDestroy(clearTimer);

  function cardsInLane(index: number) {
    return cards.filter((card) => card.lane === index);
  }

  function pushLogs(entries: string[]) {
    if (entries.length === 0) return;
    const next = entries.map((text) => ({ id: logSeq++, text }));
    logs = [...next, ...logs].slice(0, 6);
  }

  function finishImmediately() {
    clearTimer();
    cards = buildCards(true);
    articleCount = recap2026.totalPosts;
    shortsCount = recap2026.placeholders.shortsCount;
    tagCount = topTag.count;
    const summary = m.recap2026LogSummary();
    if (!logs.some((entry) => entry.text === summary)) {
      pushLogs([summary]);
    }
    liveMessage = summary;
    status = "done";
  }

  function step() {
    if (status === "done") return;
    status = "running";

    const working = cards.map((card) => ({ ...card }));
    const moving = working
      .filter((card) => !card.merged && card.lane >= 0)
      .sort((a, b) => b.lane - a.lane)[0];
    const entries: string[] = [];

    if (moving && moving.lane >= 3) {
      moving.merged = true;
      articleCount += moving.articleChunk;
      shortsCount += moving.shortsChunk;
      tagCount += moving.tagChunk;
      const merge = m.recap2026LogMerge({
        boardId: moving.boardId,
        title: moving.title,
        count: String(moving.articleChunk),
      });
      entries.push(merge);
      liveMessage = merge;
    } else if (moving) {
      moving.lane += 1;
    }

    const researchBusy = working.some(
      (card) => !card.merged && card.lane === 0,
    );
    if (!researchBusy) {
      const next = working.find((card) => card.lane < 0);
      if (next) {
        next.lane = 0;
        entries.push(
          m.recap2026LogIntake({
            boardId: next.boardId,
            title: next.title,
          }),
        );
      }
    }

    cards = working;
    pushLogs(entries);

    if (working.every((card) => card.merged)) {
      articleCount = recap2026.totalPosts;
      shortsCount = recap2026.placeholders.shortsCount;
      tagCount = topTag.count;
      status = "done";
      const doneText = m.recap2026LogDone();
      liveMessage = doneText;
      pushLogs([doneText]);
      clearTimer();
      return;
    }

    timer = setTimeout(step, 700);
  }

  $effect(() => {
    const skip = completeImmediately || prefersReducedMotion;
    if (!booted) {
      booted = true;
      if (skip) finishImmediately();
      else timer = setTimeout(step, 500);
      return;
    }
    if (skip && status !== "done") finishImmediately();
  });

  function laneState(index: number) {
    const occupied = cardsInLane(index);
    if (index === 3 && occupied.some((card) => card.merged)) return "shipped";
    if (status === "running" && occupied.some((card) => !card.merged)) {
      return "live";
    }
    return "idle";
  }
</script>

<section
  id="line"
  class="scroll-mt-16 border-t border-stone-200 bg-stone-100 px-4 py-14 text-stone-900 sm:px-6 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100"
  aria-labelledby="recap-2026-line-title"
  aria-busy={status === "running"}
>
  <div class="mx-auto max-w-6xl">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p
          class="font-mono text-xs tracking-[0.2em] text-stone-500 uppercase dark:text-stone-400"
        >
          02
        </p>
        <h2
          id="recap-2026-line-title"
          tabindex="-1"
          class="mt-2 text-3xl font-semibold text-balance"
          style="font-family: var(--font-display)"
        >
          {m.recap2026LineTitle()}
        </h2>
      </div>
      <p
        class="font-mono text-sm text-stone-600 dark:text-stone-300"
        role="status"
      >
        {status === "done"
          ? m.recap2026LineStatusDone()
          : m.recap2026LineStatusRunning()}
      </p>
    </div>
    <p
      class="mt-4 max-w-3xl text-sm leading-relaxed text-stone-600 dark:text-stone-300"
    >
      {m.recap2026LineNote()}
    </p>

    <div class="mt-8 grid gap-3 sm:grid-cols-3">
      <div
        class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      >
        <p
          class="font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026CounterArticles()}
        </p>
        <p class="mt-2 text-4xl font-semibold tabular-nums">
          {articleCount.toLocaleString("ja-JP")}
        </p>
      </div>
      <div
        class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      >
        <p
          class="flex flex-wrap items-center gap-2 font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026CounterShorts()}
          <span
            class="rounded border border-amber-700 px-1.5 py-0.5 tracking-normal text-amber-800 normal-case dark:border-amber-300 dark:text-amber-200"
          >
            {m.recap2026Placeholder()}
          </span>
        </p>
        <p class="mt-2 text-4xl font-semibold tabular-nums">
          {shortsCount.toLocaleString("ja-JP")}
        </p>
      </div>
      <div
        class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      >
        <p
          class="font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026CounterTag()}
        </p>
        <p class="mt-2 text-4xl font-semibold tabular-nums">
          {topTag.name}
          <span class="text-2xl text-stone-500 dark:text-stone-400">
            {tagCount.toLocaleString("ja-JP")}
          </span>
        </p>
      </div>
    </div>

    <div
      class="mt-6 grid gap-4 lg:grid-cols-4"
      aria-label={m.recap2026LanesLabel()}
    >
      {#each lanes as lane (lane.index)}
        {@const state = laneState(lane.index)}
        <div
          class="rounded-lg border bg-white p-3 dark:bg-stone-900 {state ===
          'live'
            ? 'border-amber-700 dark:border-amber-400'
            : state === 'shipped'
              ? 'border-green-700 dark:border-green-400'
              : 'border-stone-200 dark:border-stone-800'}"
        >
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="font-mono text-sm font-medium">
              <span class="text-stone-500 dark:text-stone-400"
                >0{lane.index + 1}</span
              >
              {lane.label}
            </h3>
            {#if state === "live"}
              <span class="font-mono text-xs text-amber-800 dark:text-amber-200"
                >{m.recap2026LaneLive()}</span
              >
            {:else if state === "shipped"}
              <span class="font-mono text-xs text-green-800 dark:text-green-300"
                >{m.recap2026LaneShipped()}</span
              >
            {/if}
          </div>
          <div class="mt-3 space-y-2">
            {#each cardsInLane(lane.index) as card (card.boardId)}
              <a
                href={localizeHref(card.href)}
                in:fly={{
                  y: motionDuration ? 8 : 0,
                  duration: motionDuration,
                }}
                class="block rounded border border-stone-200 p-3 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:border-stone-700 dark:hover:bg-stone-800 dark:focus-visible:outline-stone-100"
              >
                <span
                  class="flex items-center justify-between gap-2 font-mono text-xs text-stone-500 dark:text-stone-400"
                >
                  <span>{card.boardId}</span>
                  <span>{card.tag}</span>
                </span>
                <span class="mt-1 line-clamp-2 text-sm leading-snug"
                  >{card.title}</span
                >
                {#if card.merged}
                  <span
                    class="mt-2 inline-block font-mono text-xs text-green-800 dark:text-green-300"
                  >
                    {m.recap2026Merged()}
                  </span>
                {/if}
              </a>
            {:else}
              <p
                class="py-6 text-center font-mono text-xs text-stone-400 dark:text-stone-500"
              >
                {m.recap2026LaneEmpty()}
              </p>
            {/each}
          </div>
        </div>
      {/each}
    </div>

    <div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
      <div>
        <h3
          class="font-mono text-xs tracking-[0.16em] text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026LogLabel()}
        </h3>
        <ol class="mt-2 space-y-1">
          {#each logs as entry (entry.id)}
            <li
              class="font-mono text-xs leading-relaxed text-stone-700 sm:text-sm dark:text-stone-300"
            >
              {entry.text}
            </li>
          {:else}
            <li class="font-mono text-xs text-stone-400">
              {m.recap2026LaneEmpty()}
            </li>
          {/each}
        </ol>
        <p class="sr-only" aria-live="polite">{liveMessage}</p>
      </div>
      <div class="flex flex-wrap gap-3">
        {#if status !== "done"}
          <button
            type="button"
            class="inline-flex min-h-11 items-center rounded border border-stone-300 px-4 text-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:border-stone-600 dark:hover:bg-stone-800 dark:focus-visible:outline-stone-100"
            onclick={finishImmediately}
          >
            {m.recap2026SkipLine()}
          </button>
        {/if}
        <button
          type="button"
          class="inline-flex min-h-11 items-center rounded bg-stone-900 px-4 text-sm text-white transition-colors hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-300 dark:focus-visible:outline-stone-100"
          onclick={onHighlights}
        >
          {m.recap2026ToHighlights()}
        </button>
      </div>
    </div>
  </div>
</section>
