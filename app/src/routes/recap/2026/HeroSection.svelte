<script lang="ts">
  import { m } from "$paraglide/messages";

  interface Props {
    onStart: () => void;
  }

  let { onStart }: Props = $props();
</script>

<section
  id="hero"
  class="flex min-h-[calc(100vh-3.5rem)] scroll-mt-16 flex-col justify-center bg-stone-50 px-5 py-16 text-stone-900 dark:bg-stone-950 dark:text-stone-100"
  aria-labelledby="recap-2026-hero-title"
>
  <div class="mx-auto w-full max-w-3xl">
    <h1
      id="recap-2026-hero-title"
      tabindex="-1"
      class="text-4xl leading-tight font-semibold text-balance sm:text-6xl"
      style="font-family: var(--font-display)"
    >
      <span
        class="block font-mono text-sm tracking-[0.2em] text-stone-500 uppercase dark:text-stone-400"
        style="font-family: var(--font-mono)"
      >
        2026
      </span>
      <span class="mt-4 block">azukiazusa.dev<br />Factory Report</span>
    </h1>
    <p
      class="mt-6 max-w-2xl text-lg leading-relaxed text-stone-700 dark:text-stone-300"
    >
      {m.recap2026HeroSubtitle()}
    </p>
    <div class="mt-10 flex flex-wrap items-center gap-4">
      <button
        type="button"
        class="inline-flex min-h-11 items-center rounded bg-stone-900 px-5 text-sm font-medium text-white transition-colors hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-300 dark:focus-visible:outline-stone-100"
        aria-label={m.recap2026StartLabel()}
        onclick={onStart}
      >
        {m.recap2026Start()}
      </button>
    </div>
  </div>
</section>
