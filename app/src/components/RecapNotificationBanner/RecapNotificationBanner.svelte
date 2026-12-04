<script lang="ts">
  import { onMount } from "svelte";
  import { m } from "$paraglide/messages";
  import { localizeHref } from "$paraglide/runtime";
  import {
    RECAP_2026_BANNER_KEY,
    RECAP_2026_PATH,
    isRecap2026Announced,
  } from "#lib/recapAnnouncement.js";

  const mincho =
    "'Shippori Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', serif";

  // SSR とハイドレーションの間にちらつかないよう、最初は出さない
  let visible = $state(false);

  onMount(() => {
    visible =
      isRecap2026Announced() &&
      localStorage.getItem(RECAP_2026_BANNER_KEY) === null;
  });

  const dismiss = () => {
    localStorage.setItem(RECAP_2026_BANNER_KEY, "true");
    visible = false;
  };
</script>

{#if visible}
  <!-- 雑誌の帯のようなお知らせ。生成りの紙に朱色の 1 色 -->
  <aside
    aria-label="Recap"
    class="relative flex items-center justify-center gap-3 border-y-4 border-[#b4301a] bg-[#f4efe4] px-12 py-2.5 text-[#1f1c19]"
  >
    <p class="text-center text-sm md:text-base" style:font-family={mincho}>
      <span class="font-bold">{m.recap2026BannerText()}</span>
      <a
        href={localizeHref(`${RECAP_2026_PATH}/`)}
        class="ml-2 font-bold text-[#b4301a] underline underline-offset-4 hover:no-underline"
      >
        {m.recap2026BannerLink()} →
      </a>
    </p>
    <button
      type="button"
      onclick={dismiss}
      class="absolute right-3 rounded-full p-1.5 hover:bg-[#1f1c19]/10"
      aria-label={m.recap2026BannerClose()}
    >
      <svg
        aria-hidden="true"
        class="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <path d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  </aside>
{/if}
