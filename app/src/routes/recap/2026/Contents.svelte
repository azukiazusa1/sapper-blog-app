<script lang="ts">
  import { m } from "$paraglide/messages";
  import { features, type FeatureId } from "./Data2026";
  import { featureNumber, featureQuestion } from "./featureText";

  interface Props {
    /** 表示済みの特集。チェックを付ける */
    shown: FeatureId[];
    onselect: (id: FeatureId) => void;
  }

  let { shown, onselect }: Props = $props();
</script>

<ol class="divide-y divide-dotted divide-[color:var(--r26-ink)]">
  {#each features as feature (feature.id)}
    {@const isShown = shown.includes(feature.id)}
    <li>
      <button
        type="button"
        class="group grid w-full grid-cols-[2.5rem_1fr_auto] items-baseline gap-3 py-3 text-left sm:grid-cols-[3.5rem_1fr_auto]"
        onclick={() => onselect(feature.id)}
      >
        <span
          class="r26-serif r26-vermilion-text text-xl font-black sm:text-2xl"
          aria-hidden="true"
        >
          {featureNumber(feature.id)}
        </span>
        <span
          class="r26-mincho text-lg font-bold group-hover:underline sm:text-2xl"
        >
          <span class="sr-only"
            >{m.recap2026FeatureLabel({
              number: featureNumber(feature.id),
            })}</span
          >
          {featureQuestion(feature.id)}
          {#if isShown}
            <!-- 読んだ特集には赤ペンのチェック -->
            <svg
              aria-hidden="true"
              class="r26-vermilion ml-1 inline-block h-6 w-6 align-[-0.2em]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M3 13c3 2 5 5 6 7 3-7 7-12 12-16" />
            </svg>
            <span class="sr-only">{m.recap2026Shown()}</span>
          {/if}
        </span>
        <span class="r26-serif r26-muted text-sm">
          {m.recap2026Folio({ page: feature.page })}
        </span>
      </button>
    </li>
  {/each}
</ol>
