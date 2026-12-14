<script lang="ts">
  import { m } from "$paraglide/messages";
  import { recap2026 } from "../Data2026";

  const talks = recap2026.talks;
  const date = (value: string | null) =>
    value === null ? null : value.slice(5).replace("-", ".");
</script>

<!-- 公演チラシ。墨ベタの帯は紙の左右の端まで裁ち落とす -->
<div
  class="-mx-6 bg-[color:var(--r26-ink)] px-6 py-5 text-[color:var(--r26-paper)] sm:-mx-10 sm:px-10"
>
  <p
    class="r26-serif text-5xl leading-none font-black tracking-tight sm:text-6xl"
  >
    {m.recap2026TalksTour()}
  </p>
  <p class="r26-mincho mt-3 text-lg">
    {m.recap2026TalksTotal({ count: talks.length })}
  </p>
</div>

<ol class="mt-4">
  {#each talks as talk, i (i)}
    <li
      class="r26-rule grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 border-b border-dotted py-3 last:border-b-0 sm:grid-cols-[6rem_9rem_1fr]"
    >
      <p
        class="r26-serif r26-vermilion-text text-2xl leading-none font-black whitespace-nowrap sm:text-3xl"
      >
        {#if date(talk.date)}
          {date(talk.date)}
        {:else}
          <span class="text-sm font-bold">{m.recap2026TalkDateTbd()}</span>
        {/if}
      </p>
      <p class="text-xs font-bold tracking-wide break-words">
        {talk.event()}
      </p>
      <p
        class="r26-mincho col-span-2 text-base leading-snug font-bold sm:col-span-1"
      >
        {#if talk.url}
          <a class="r26-link" href={talk.url}>{talk.title()}</a>
        {:else}
          {talk.title()}
        {/if}
      </p>
    </li>
  {/each}
</ol>
