<script lang="ts">
  import { tick } from "svelte";
  import { m } from "$paraglide/messages";
  import { localizeHref } from "$paraglide/runtime";
  import Ogp from "../../../components/Ogp.svelte";
  import PrevIcon from "../../../components/Icons/Prev.svelte";
  import HeroSection from "./HeroSection.svelte";
  import FactoryFloor from "./FactoryFloor.svelte";
  import Highlights from "./Highlights.svelte";
  import FinalRecap from "./FinalRecap.svelte";

  type SectionId = "hero" | "line" | "highlights" | "recap";

  const order: SectionId[] = ["hero", "line", "highlights", "recap"];

  let furthest = $state(0);
  let current = $state<SectionId>("hero");
  let skippedLine = $state(false);
  let prefersReducedMotion = $state(false);

  const steps = $derived([
    { id: "hero" as const, label: m.recap2026NavHero() },
    { id: "line" as const, label: m.recap2026NavLine() },
    { id: "highlights" as const, label: m.recap2026NavHighlights() },
    { id: "recap" as const, label: m.recap2026NavReport() },
  ]);

  $effect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      prefersReducedMotion = media.matches;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  });

  async function go(id: SectionId) {
    const index = order.indexOf(id);
    if (furthest < 1 && index > 1) skippedLine = true;
    if (index > furthest) furthest = index;
    current = id;
    await tick();
    const section = document.getElementById(id);
    if (!section) return;
    section.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
    const heading = section.querySelector("h1, h2");
    if (heading instanceof HTMLElement) heading.focus();
  }
</script>

<svelte:head>
  <title>2026 azukiazusa.dev Factory Report</title>
  <link rel="canonical" href="https://azukiazusa.dev/recap/2026" />
  <meta name="description" content={m.recap2026MetaDescription()} />
</svelte:head>

<Ogp
  title="2026 azukiazusa.dev Factory Report"
  description={m.recap2026MetaDescription()}
  url="https://azukiazusa.dev/recap/2026"
/>

<div class="bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
  <nav
    aria-label={m.recap2026NavLabel()}
    class="sticky top-0 z-40 flex items-center gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2 dark:border-stone-800 dark:bg-stone-950"
  >
    <a
      href={localizeHref("/recap")}
      class="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-stone-600 transition-colors hover:bg-stone-200 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:outline-stone-100"
    >
      <span class="sr-only">{m.shortBack()}</span>
      <PrevIcon className="h-5 w-5" />
    </a>
    <ol class="flex flex-1 gap-1 overflow-x-auto">
      {#each steps as step, index (step.id)}
        <li>
          <button
            type="button"
            class="inline-flex min-h-11 items-center rounded px-3 font-mono text-xs tracking-wide whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:focus-visible:outline-stone-100 {current ===
            step.id
              ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-950'
              : 'text-stone-600 hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-800'}"
            aria-current={current === step.id ? "step" : undefined}
            onclick={() => go(step.id)}
          >
            0{index + 1}
            {step.label}
          </button>
        </li>
      {/each}
    </ol>
  </nav>

  <HeroSection onStart={() => go("line")} />

  {#if furthest >= 1}
    <FactoryFloor
      completeImmediately={skippedLine}
      {prefersReducedMotion}
      onHighlights={() => go("highlights")}
    />
  {/if}

  {#if furthest >= 2}
    <Highlights onReport={() => go("recap")} />
  {/if}

  {#if furthest >= 3}
    <FinalRecap />
  {/if}
</div>
