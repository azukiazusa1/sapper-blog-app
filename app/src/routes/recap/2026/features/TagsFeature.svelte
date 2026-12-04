<script lang="ts">
  import { m } from "$paraglide/messages";
  import { localizeHref } from "$paraglide/runtime";
  import { recap2026 } from "../Data2026";

  const tags = recap2026.topTags;
  const max = Math.max(...tags.map((tag) => tag.count));
  const min = Math.min(...tags.map((tag) => tag.count));

  // 本数に比例して 1.25rem〜5.5rem の大きさにする
  const size = (count: number) =>
    max === min ? 3 : 1.25 + ((count - min) / (max - min)) * 4.25;

  // 英字だけのタグは欧文の書体、日本語を含むタグは明朝で組む
  const ascii = (name: string) => /^[ -~]*$/.test(name);
</script>

<!-- 本文の裏に敷く飾りの記号。左端で裁ち落とす -->
<div
  aria-hidden="true"
  class="r26-serif pointer-events-none absolute top-6 -left-[12%] text-[18rem] leading-none font-black text-[color:var(--r26-ink)] opacity-[0.06] select-none"
>
  #
</div>

<p class="r26-muted relative text-sm">{m.recap2026TagsLead()}</p>

<ol class="relative my-auto flex flex-wrap items-baseline gap-x-6 gap-y-4 py-8">
  {#each tags as tag, i (tag.name)}
    <li
      class="leading-none"
      class:r26-mincho={!ascii(tag.name)}
      class:r26-serif={ascii(tag.name)}
      class:font-black={i < 3}
      class:font-bold={i >= 3}
      style:font-size="{size(tag.count)}rem"
    >
      {#if tag.slug}
        <a
          class="hover:text-[color:var(--r26-vermilion-text)] hover:underline"
          href={localizeHref(`/tags/${tag.slug}/`)}>{tag.name}</a
        >
      {:else}
        {tag.name}
      {/if}
      <span
        class="r26-vermilion-text ml-1 align-super font-sans text-xs font-bold"
      >
        {m.recap2026TagCount({ count: tag.count })}
      </span>
    </li>
  {/each}
</ol>
