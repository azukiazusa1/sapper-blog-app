<script lang="ts">
  import { m } from "$paraglide/messages";
  import { localizeHref } from "$paraglide/runtime";
  import { confirmedTalkCount, recap2026 } from "./Data2026";

  const pageUrl = "https://azukiazusa.dev/recap/2026";
  const shareText = $derived(m.recap2026MetaDescription());
</script>

<section
  id="recap"
  class="scroll-mt-16 border-t border-stone-200 bg-stone-50 px-4 py-16 text-stone-900 sm:px-6 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100"
  aria-labelledby="recap-2026-report-title"
>
  <div
    class="mx-auto flex min-h-[calc(100vh-8rem)] max-w-5xl flex-col justify-center"
  >
    <p
      class="font-mono text-xs tracking-[0.2em] text-stone-500 uppercase dark:text-stone-400"
    >
      04
    </p>
    <h2
      id="recap-2026-report-title"
      tabindex="-1"
      class="mt-2 text-3xl font-semibold text-balance sm:text-5xl"
      style="font-family: var(--font-display)"
    >
      {m.recap2026ReportTitle()}
    </h2>

    <dl class="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div
        class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      >
        <dt
          class="font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026StatArticles()}
        </dt>
        <dd class="mt-2 text-4xl font-semibold tabular-nums">
          {recap2026.totalPosts.toLocaleString("ja-JP")}
        </dd>
      </div>
      <div
        class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      >
        <dt
          class="font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026StatCharacters()}
        </dt>
        <dd class="mt-2 text-4xl font-semibold tabular-nums">
          {recap2026.totalCharacters.toLocaleString("ja-JP")}
        </dd>
        <p
          class="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400"
        >
          {m.recap2026CharactersNote()}
        </p>
      </div>
      <div
        class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      >
        <dt
          class="font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026StatTalks()}
        </dt>
        <dd class="mt-2 text-4xl font-semibold tabular-nums">
          {confirmedTalkCount.toLocaleString("ja-JP")}
        </dd>
        <p
          class="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400"
        >
          {m.recap2026TalksCaption()}
        </p>
      </div>
      <div
        class="rounded-lg border border-amber-700 bg-white p-4 dark:border-amber-300 dark:bg-stone-900"
      >
        <dt
          class="flex flex-wrap items-center gap-2 font-mono text-xs tracking-wider text-stone-500 uppercase dark:text-stone-400"
        >
          {m.recap2026StatShorts()}
          <span
            class="rounded border border-amber-700 px-1.5 py-0.5 tracking-normal text-amber-800 normal-case dark:border-amber-300 dark:text-amber-200"
          >
            {m.recap2026Placeholder()}
          </span>
        </dt>
        <dd class="mt-2 text-4xl font-semibold tabular-nums">
          {recap2026.placeholders.shortsCount.toLocaleString("ja-JP")}
        </dd>
      </div>
    </dl>

    <div class="mt-8">
      <h3
        class="font-mono text-xs tracking-[0.16em] text-stone-500 uppercase dark:text-stone-400"
      >
        {m.recap2026TagsTitle()}
      </h3>
      <ul class="mt-3 flex flex-wrap gap-2">
        {#each recap2026.topTags as tag (tag.name)}
          <li
            class="rounded border border-stone-200 bg-white px-3 py-2 font-mono text-sm dark:border-stone-800 dark:bg-stone-900"
          >
            {tag.name}
            <span class="text-stone-500 tabular-nums dark:text-stone-400"
              >{tag.count}</span
            >
          </li>
        {/each}
      </ul>
    </div>

    <p class="mt-10 max-w-2xl text-xl leading-relaxed text-balance">
      {m.recap2026Closing()}
    </p>

    <div class="mt-8 flex flex-wrap gap-3">
      <a
        href={localizeHref("/")}
        class="inline-flex min-h-11 items-center rounded bg-stone-900 px-4 text-sm text-white transition-colors hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-300 dark:focus-visible:outline-stone-100"
      >
        {m.recap2026ViewBlog()}
      </a>
      <a
        href={`https://x.com/intent/tweet?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(shareText)}`}
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex min-h-11 items-center rounded border border-stone-300 px-4 text-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:border-stone-600 dark:hover:bg-stone-800 dark:focus-visible:outline-stone-100"
      >
        {m.shareOnX()}
        <span class="sr-only">{m.recap2026NewTab()}</span>
      </a>
    </div>
  </div>
</section>
