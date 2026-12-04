<script lang="ts">
  import { m } from "$paraglide/messages";
  import { getLocale, localizeHref } from "$paraglide/runtime";
  import { recap2026 } from "../Data2026";

  const locale = getLocale() === "en" ? "en" : "ja";
  const [first, ...rest] = recap2026.popularPosts;
  const others = rest.slice(0, 2);
  const href = (slug: string) => localizeHref(`/blog/${slug}/`);
  const views = (value: number | null) =>
    value === null
      ? null
      : m.recap2026Views({ views: value.toLocaleString(locale) });
</script>

{#if first}
  <article class="relative grid grid-cols-12" aria-labelledby="r26-popular-1">
    <!-- サムネイルの版面は紙の左端まで裁ち落とす。イラストは透過 PNG なので色の版を敷く -->
    <div
      class="col-span-12 -mx-6 flex aspect-[3/2] items-center justify-center bg-[color:rgb(180_48_26/0.09)] sm:col-span-10 sm:mr-0 sm:-ml-10"
    >
      {#if first.thumbnail}
        <img
          src="{first.thumbnail.url}?fm=webp&w=720"
          alt=""
          width="720"
          height="480"
          class="h-[78%] w-auto max-w-[85%] object-contain"
        />
      {/if}
    </div>
    <!-- 順位はサムネイルの角に重ねる -->
    <p
      class="r26-serif r26-vermilion pointer-events-none relative z-10 col-span-12 -mt-16 text-8xl leading-none font-black sm:col-span-3 sm:col-start-10 sm:-mt-28 sm:-ml-6 sm:text-[9rem]"
    >
      <span class="sr-only">{m.recap2026PopularRank({ rank: 1 })}</span>
      <span aria-hidden="true">1</span>
    </p>
    <div class="col-span-12 pt-3 sm:col-span-9 sm:col-start-2 sm:-mt-12">
      <h3
        id="r26-popular-1"
        class="r26-mincho text-2xl leading-snug font-extrabold"
      >
        <a class="r26-link" href={href(first.slug)}>{first.title[locale]}</a>
      </h3>
      <p class="r26-muted mt-3 line-clamp-3 text-sm leading-relaxed">
        {first.about[locale]}
      </p>
      {#if views(first.views)}
        <p class="r26-serif r26-vermilion-text mt-3 text-lg font-bold">
          {views(first.views)}
        </p>
      {/if}
    </div>
  </article>

  {#if others.length > 0}
    <ol class="r26-rule mt-8 grid gap-6 border-t pt-5 sm:grid-cols-2" start="2">
      {#each others as post, i (post.slug)}
        <li class="flex gap-3">
          <span
            class="r26-serif r26-vermilion text-4xl leading-none font-black"
          >
            <span class="sr-only"
              >{m.recap2026PopularRank({ rank: i + 2 })}</span
            >
            <span aria-hidden="true">{i + 2}</span>
          </span>
          <div>
            <a class="r26-mincho r26-link font-bold" href={href(post.slug)}
              >{post.title[locale]}</a
            >
            {#if views(post.views)}
              <p class="r26-serif r26-muted mt-1 text-sm">
                {views(post.views)}
              </p>
            {/if}
          </div>
        </li>
      {/each}
    </ol>
  {/if}
{:else}
  <p class="r26-muted">{m.recap2026PopularPending()}</p>
{/if}
