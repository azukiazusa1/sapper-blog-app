<script lang="ts">
  import { m } from "$paraglide/messages";
  import { localizeHref } from "$paraglide/runtime";
  import { confirmedTalkCount, recap2026 } from "./Data2026";

  interface Props {
    onReport: () => void;
  }

  let { onReport }: Props = $props();
</script>

<section
  id="highlights"
  class="scroll-mt-16 border-t border-stone-200 bg-stone-50 px-4 py-14 text-stone-900 sm:px-6 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100"
  aria-labelledby="recap-2026-highlights-title"
>
  <div class="mx-auto max-w-4xl">
    <p
      class="font-mono text-xs tracking-[0.2em] text-stone-500 uppercase dark:text-stone-400"
    >
      03
    </p>
    <h2
      id="recap-2026-highlights-title"
      tabindex="-1"
      class="mt-2 text-3xl font-semibold text-balance"
      style="font-family: var(--font-display)"
    >
      {m.recap2026HighlightsTitle()}
    </h2>

    <div class="mt-10">
      <h3 class="text-xl font-semibold">{m.recap2026PopularTitle()}</h3>
      <p
        class="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300"
      >
        {m.recap2026PopularNote()}
      </p>
      <ol class="mt-4 space-y-3">
        {#each recap2026.placeholders.popularPosts as post, index (post.href)}
          <li
            class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <span
                class="font-mono text-xs text-stone-500 dark:text-stone-400"
              >
                {index + 1}
              </span>
              <span
                class="rounded border border-amber-700 px-1.5 py-0.5 font-mono text-xs text-amber-800 dark:border-amber-300 dark:text-amber-200"
              >
                {m.recap2026Placeholder()}
                {post.views.toLocaleString("ja-JP")}
                {m.recap2026Views()}
              </span>
            </div>
            <a
              href={localizeHref(post.href)}
              class="mt-2 inline-block text-base leading-snug underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:decoration-stone-600 dark:hover:decoration-stone-100 dark:focus-visible:outline-stone-100"
            >
              {post.title}
            </a>
          </li>
        {/each}
      </ol>
    </div>

    <div class="mt-12">
      <h3 class="text-xl font-semibold">{m.recap2026TalksTitle()}</h3>
      <p
        class="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300"
      >
        {m.recap2026TalksNote({ count: String(confirmedTalkCount) })}
      </p>
      <ol class="mt-4 space-y-3">
        {#each recap2026.talks as talk (talk.eventDate + talk.eventTitle)}
          <li
            class="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
          >
            <p class="font-mono text-xs text-stone-500 dark:text-stone-400">
              <time datetime={talk.eventDate}>{talk.eventDate}</time>
            </p>
            <h4 class="mt-1 text-base font-semibold">{talk.eventTitle}</h4>
            {#if talk.placeholder || !talk.presentationTitle}
              <p class="mt-2 text-sm text-stone-700 dark:text-stone-300">
                <span
                  class="mr-2 rounded border border-amber-700 px-1.5 py-0.5 font-mono text-xs text-amber-800 dark:border-amber-300 dark:text-amber-200"
                >
                  {m.recap2026Placeholder()}
                </span>
                {m.recap2026TitlePending()}
              </p>
            {:else if talk.presentationLink}
              <a
                href={talk.presentationLink}
                target="_blank"
                rel="noopener noreferrer"
                class="mt-2 inline-block text-sm leading-snug underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:decoration-stone-600 dark:hover:decoration-stone-100 dark:focus-visible:outline-stone-100"
              >
                {talk.presentationTitle}
                <span class="sr-only">{m.recap2026NewTab()}</span>
              </a>
            {:else}
              <p class="mt-2 text-sm">{talk.presentationTitle}</p>
            {/if}
            {#if talk.description}
              <p
                class="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300"
              >
                {talk.description}
              </p>
            {/if}
          </li>
        {/each}
      </ol>
    </div>

    <div class="mt-10">
      <button
        type="button"
        class="inline-flex min-h-11 items-center rounded bg-stone-900 px-4 text-sm text-white transition-colors hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-300 dark:focus-visible:outline-stone-100"
        onclick={onReport}
      >
        {m.recap2026ToReport()}
      </button>
    </div>
  </div>
</section>
