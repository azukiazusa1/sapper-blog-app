<script lang="ts">
  import { onMount, tick } from "svelte";
  import { m } from "$paraglide/messages";
  import { getLocale, localizeHref } from "$paraglide/runtime";

  interface QuizItem {
    slug: string;
    title: string;
    question: string;
    answers: Array<{ text: string; correct: boolean; explanation: string }>;
  }

  const locale = getLocale() === "en" ? "en" : "ja";
  const marks = ["①", "②", "③", "④", "⑤", "⑥"];

  let items = $state<QuizItem[] | null>(null);
  let failed = $state(false);
  let current = $state<QuizItem | null>(null);
  let picked = $state<number | null>(null);
  let questionEl = $state<HTMLElement | null>(null);
  const asked = new Set<number>();

  const correctIndex = $derived(
    current ? current.answers.findIndex((answer) => answer.correct) : -1,
  );
  const isCorrect = $derived(picked !== null && picked === correctIndex);

  // `code` だけを <code> にする。それ以外の Markdown は文字のまま出す
  const segments = (text: string) =>
    text
      .split(/(`[^`]+`)/)
      .map((part) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 1
          ? { code: true, text: part.slice(1, -1) }
          : { code: false, text: part },
      );

  const next = async () => {
    if (!items || items.length === 0) return;
    if (asked.size >= items.length) asked.clear();
    let index = Math.floor(Math.random() * items.length);
    while (asked.has(index)) index = (index + 1) % items.length;
    asked.add(index);
    current = items[index];
    picked = null;
  };

  const another = async () => {
    await next();
    await tick();
    questionEl?.focus();
  };

  const choose = (index: number) => {
    if (picked !== null) return;
    picked = index;
  };

  onMount(async () => {
    try {
      const res = await fetch(`/recap/2026/quiz-${locale}.json`);
      if (!res.ok) throw new Error(String(res.status));
      items = await res.json();
      await next();
    } catch {
      failed = true;
    }
  });
</script>

{#snippet rich(text: string)}
  {#each segments(text) as part, i (i)}
    {#if part.code}
      <code
        class="rounded-sm bg-[color:rgb(31_28_25/0.07)] px-1 font-mono text-[0.9em]"
        >{part.text}</code
      >
    {:else}
      {part.text}
    {/if}
  {/each}
{/snippet}

<!-- 読者クイズ欄。左上に大きな Q を裁ち落とす -->
<div
  aria-hidden="true"
  class="r26-serif r26-vermilion pointer-events-none absolute -top-10 -left-[14%] text-[12rem] leading-none font-black italic opacity-20 select-none"
>
  Q
</div>

<p class="r26-muted relative text-sm">
  {m.recap2026QuizLead({ count: items?.length ?? "…" })}
</p>

{#if failed}
  <p class="mt-6">{m.recap2026QuizError()}</p>
{:else if !current}
  <p class="r26-muted mt-6" role="status">{m.recap2026QuizLoading()}</p>
{:else}
  <div class="relative mt-6">
    <p
      bind:this={questionEl}
      tabindex="-1"
      class="r26-mincho text-xl leading-relaxed font-bold"
    >
      {@render rich(current.question)}
    </p>

    <ol class="mt-5 space-y-2" aria-label={m.recap2026QuizChoices()}>
      {#each current.answers as answer, i (i)}
        <li>
          <button
            type="button"
            class="relative flex w-full gap-3 rounded-sm px-3 py-2 text-left leading-relaxed transition-colors {picked ===
            null
              ? 'hover:bg-[color:rgb(31_28_25/0.06)]'
              : 'cursor-default'}"
            aria-disabled={picked !== null}
            aria-pressed={picked === i}
            onclick={() => choose(i)}
          >
            <span
              class="r26-serif relative shrink-0 text-lg leading-snug font-bold"
            >
              {marks[i] ?? i + 1}
              {#if picked !== null && i === correctIndex}
                <!-- 赤ペンの丸 -->
                <svg
                  aria-hidden="true"
                  class="r26-vermilion absolute -top-2 -left-2 h-11 w-11"
                  viewBox="0 0 44 44"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.6"
                  stroke-linecap="round"
                >
                  <path
                    d="M22 5c10 0 18 7 17 17-1 9-9 16-18 16S4 31 5 21C6 12 13 6 24 6c3 0 5 1 7 2"
                  />
                </svg>
              {/if}
              {#if picked === i && i !== correctIndex}
                <!-- 赤ペンのバツ -->
                <svg
                  aria-hidden="true"
                  class="r26-vermilion absolute -top-1.5 -left-1.5 h-10 w-10"
                  viewBox="0 0 40 40"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.8"
                  stroke-linecap="round"
                >
                  <path d="M8 9c8 7 15 14 24 23M31 8C23 16 16 24 9 32" />
                </svg>
              {/if}
            </span>
            <span>{@render rich(answer.text)}</span>
          </button>
        </li>
      {/each}
    </ol>

    <div aria-live="polite" class="mt-5">
      {#if picked !== null}
        <div class="r26-rule border-t border-dashed pt-4">
          <p class="r26-pen text-2xl">
            {isCorrect ? m.recap2026QuizCorrect() : m.recap2026QuizWrong()}
            {#if !isCorrect}
              <span class="text-lg">
                {m.recap2026QuizCorrectAnswer({
                  number: marks[correctIndex] ?? String(correctIndex + 1),
                })}
              </span>
            {/if}
          </p>
          {#if !isCorrect}
            <p class="mt-2 text-sm leading-relaxed">
              {@render rich(current.answers[picked].explanation)}
            </p>
          {/if}
          <p class="mt-2 text-sm leading-relaxed">
            {@render rich(current.answers[correctIndex].explanation)}
          </p>
        </div>
      {/if}
    </div>

    <div class="mt-5 flex flex-wrap items-center justify-between gap-4">
      <p class="r26-muted text-xs">
        {m.recap2026QuizSource()}<a
          class="r26-link"
          href={localizeHref(`/blog/${current.slug}/`)}>{current.title}</a
        >
      </p>
      {#if picked !== null}
        <button
          type="button"
          class="r26-mincho rounded-sm bg-[color:var(--r26-ink)] px-4 py-2 font-bold text-[color:var(--r26-paper)] hover:bg-[color:var(--r26-vermilion-text)]"
          onclick={another}
        >
          {m.recap2026QuizNext()}
        </button>
      {/if}
    </div>
  </div>
{/if}
