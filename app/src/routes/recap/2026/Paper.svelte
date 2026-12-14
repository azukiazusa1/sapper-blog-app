<script lang="ts">
  import type { Snippet } from "svelte";
  import { m } from "$paraglide/messages";
  import { pageTurn, type PullSource } from "./pageTurn";

  interface Props {
    id: string;
    /** 目次と一致するノンブル */
    page: number;
    /** 特集番号（01〜06） */
    number: string;
    title: string;
    /** 着地した順番。左右の寄せと傾きを決める */
    order: number;
    /** 動き始めるまでの遅れ（秒） */
    delay?: number;
    /** ラックの中でこの紙があった場所。そこから引き抜いて置く */
    source?: PullSource;
    dealFrom?: HTMLElement;
    onfinish: () => void;
    /** false のあいだは置く動きを待つ */
    start?: boolean;
    heading?: HTMLHeadingElement | null;
    children: Snippet;
  }

  let {
    id,
    page,
    number,
    title,
    order,
    delay = 0,
    source,
    dealFrom,
    onfinish,
    start = true,
    heading = $bindable(),
    children,
  }: Props = $props();

  const side = $derived(order % 2 === 0 ? "start" : "end");
  // 着地後の傾きは ±1〜2°。左に寄せた紙は左へ、右に寄せた紙は右へ少し傾ける
  const tilt = $derived(
    (side === "start" ? -1 : 1) * (1 + ((order * 7) % 10) / 10),
  );
</script>

<div
  class="r26-slot"
  data-r26-anchor
  class:r26-slot-start={side === "start"}
  class:r26-slot-end={side === "end"}
  class:r26-slot-overlap={order > 0}
  style:z-index={order + 1}
>
  <article
    {id}
    aria-labelledby="{id}-title"
    class="r26-paper r26-sheet relative flex w-[min(40rem,100%)] flex-col overflow-hidden px-6 pt-5 pb-4 sm:px-10 sm:pt-7 lg:pb-20"
    style:--r26-tilt="{tilt}deg"
    use:pageTurn={{
      motion: "place",
      delay,
      source,
      dealFrom,
      onfinish,
      start,
      from: side === "start" ? -1 : 1,
    }}
  >
    <header
      class="r26-rule flex items-baseline justify-between border-b pb-2 text-xs tracking-wider"
    >
      <span class="r26-serif italic">azukiazusa.dev</span>
      <span class="r26-mincho">{m.recap2026IssueName()}</span>
    </header>

    <div class="mt-6 flex items-baseline gap-3">
      <span
        class="r26-serif r26-vermilion-text text-sm font-bold tracking-widest"
      >
        {m.recap2026FeatureLabel({ number })}
      </span>
    </div>
    <h2
      id="{id}-title"
      bind:this={heading}
      tabindex="-1"
      class="r26-mincho relative z-10 mt-1 text-3xl leading-tight font-extrabold sm:text-4xl"
    >
      {title}
    </h2>

    <div class="relative mt-6 flex flex-1 flex-col">
      {@render children()}
    </div>

    <footer
      class="r26-rule r26-muted mt-8 flex justify-between border-t pt-2 text-xs"
    >
      <span class="r26-mincho">{m.recap2026IssueName()}</span>
      <span class="r26-serif">{m.recap2026Folio({ page })}</span>
    </footer>
  </article>
</div>

<style>
  .r26-slot {
    position: relative;
    display: flex;
    justify-content: center;
  }

  .r26-slot-overlap {
    margin-top: 2.5rem;
  }

  /* 広い画面では左右交互に寄せ、上の紙の裾の余白（lg:pb-20）にだけ重ねる */
  @media (min-width: 64rem) {
    .r26-slot-start {
      justify-content: flex-start;
      padding-left: 4%;
    }

    .r26-slot-end {
      justify-content: flex-end;
      padding-right: 4%;
    }

    .r26-slot-overlap {
      margin-top: -4.5rem;
    }
  }
</style>
