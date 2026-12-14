<script lang="ts">
  import { m } from "$paraglide/messages";
  import { getLocale } from "$paraglide/runtime";
  import { recap2026 } from "./Data2026";

  interface Props {
    /** ページ内の見出し。撮影用のページでは使わない */
    heading?: HTMLHeadingElement | null;
    showHeading?: boolean;
  }

  let { heading = $bindable(), showHeading = true }: Props = $props();

  const locale = getLocale() === "en" ? "en" : "ja";
  const format = (value: number) => value.toLocaleString(locale);
  const tags = recap2026.topTags.slice(0, 3).map((tag) => tag.name);
  const popular = recap2026.popularPosts[0] ?? null;
  const monthly = recap2026.monthly;
  const max = Math.max(...monthly);
</script>

<div class="r26-cover-frame">
  <section
    class="r26-paper r26-cover"
    aria-labelledby={showHeading ? "r26-cover-title" : undefined}
  >
    {#if showHeading}
      <h2
        id="r26-cover-title"
        bind:this={heading}
        tabindex="-1"
        class="sr-only"
      >
        {m.recap2026CoverHeading()}
      </h2>
    {/if}

    <header class="r26-cover-masthead">
      <p class="r26-serif r26-cover-title">azukiazusa.dev</p>
      <p class="r26-cover-issue">
        <span class="r26-mincho">{m.recap2026IssueName()}</span>
      </p>
    </header>

    <!-- 巨大な本数。特集の見出しの列まではみ出して重なる。上の小見出しから「今年書いた記事 136」と読む -->
    <p class="r26-cover-number">
      <span class="r26-mincho r26-cover-number-unit"
        >{m.recap2026CoverPostsLabel()}</span
      >
      <span class="r26-serif r26-vermilion r26-cover-number-value"
        >{recap2026.totalPosts}</span
      >
    </p>

    <div class="r26-cover-lines">
      <p class="r26-cover-line">
        <span class="r26-cover-kicker">{m.recap2026CoverFeaturing()}</span>
        <span class="r26-serif r26-cover-tags">{tags.join(" / ")}</span>
      </p>
      {#if popular}
        <p class="r26-cover-line">
          <span class="r26-cover-kicker">{m.recap2026CoverPopular()}</span>
          <span class="r26-mincho r26-cover-popular"
            >{popular.title[locale]}</span
          >
        </p>
      {/if}
      <p class="r26-cover-line r26-cover-facts r26-mincho">
        <span>{m.recap2026CoverTalks({ count: recap2026.talks.length })}</span>
        <span
          >{m.recap2026CoverQuiz({
            count: format(recap2026.quizQuestions[locale]),
          })}</span
        >
        <span
          >{m.recap2026CoverChars({
            chars: format(recap2026.totalChars),
          })}</span
        >
      </p>
    </div>

    <figure class="r26-cover-chart">
      <div class="r26-cover-bars" aria-hidden="true">
        {#each monthly as count, i (i)}
          <span
            style:height="{(count / max) * 100}%"
            style:background={count === max
              ? "var(--r26-vermilion)"
              : "var(--r26-ink)"}
          ></span>
        {/each}
      </div>
      <figcaption class="r26-cover-kicker">
        {m.recap2026CoverMonthly()}
      </figcaption>
    </figure>
  </section>
</div>

<style>
  .r26-cover-frame {
    isolation: isolate;
    container-type: inline-size;
    width: 100%;
  }

  .r26-cover {
    position: relative;
    overflow: hidden;
    display: grid;
    gap: 1.25rem;
    padding: 1.5rem;
  }

  .r26-cover-masthead {
    border-bottom: 3px solid var(--r26-ink);
    padding-bottom: 0.5rem;
  }

  .r26-cover-title {
    font-size: 2.6rem;
    font-weight: 900;
    font-style: italic;
    line-height: 1;
    letter-spacing: -0.02em;
  }

  .r26-cover-issue {
    margin-top: 0.4rem;
    font-weight: 800;
  }

  .r26-cover-number {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }

  .r26-cover-number-value {
    font-size: 8rem;
    font-weight: 900;
    line-height: 0.8;
    letter-spacing: -0.04em;
  }

  .r26-cover-number-unit {
    font-size: 1.5rem;
    font-weight: 800;
  }

  .r26-cover-lines {
    display: grid;
    gap: 0.9rem;
  }

  .r26-cover-line {
    display: grid;
    gap: 0.15rem;
  }

  .r26-cover-kicker {
    color: var(--r26-vermilion-text);
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.12em;
  }

  .r26-cover-tags {
    font-size: 1.75rem;
    font-weight: 900;
    line-height: 1.1;
  }

  .r26-cover-popular {
    font-size: 1.1rem;
    font-weight: 800;
    line-height: 1.4;
  }

  .r26-cover-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
    font-size: 1.1rem;
    font-weight: 800;
  }

  .r26-cover-chart {
    display: grid;
    gap: 0.3rem;
  }

  .r26-cover-bars {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    height: 4rem;
    border-bottom: 2px solid var(--r26-ink);
  }

  .r26-cover-bars span {
    flex: 1;
  }

  @container (width < 760px) {
    .r26-cover-title {
      font-size: min(2.6rem, 11cqw);
    }

    .r26-cover-number {
      flex-direction: column;
      align-items: center;
    }

    .r26-cover-number-value {
      font-size: min(11rem, 42cqw);
      white-space: nowrap;
    }
  }

  /*
   * 横長のワイド版表紙。1200×630 で撮影するので cqw で組む（1cqw = 12px）
   * 12 列のグリッドから本数をはみ出させ、特集の見出しに重ねる
   */
  @container (min-width: 760px) {
    .r26-cover {
      aspect-ratio: 1200 / 630;
      grid-template-columns: repeat(12, 1fr);
      grid-template-rows: auto 1fr auto;
      gap: 0 2cqw;
      padding: 3cqw 4cqw 3.2cqw;
    }

    .r26-cover-masthead {
      grid-column: 1 / -1;
      grid-row: 1;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      border-bottom-width: 0.35cqw;
      padding-bottom: 0.8cqw;
    }

    .r26-cover-title {
      font-size: 7.2cqw;
    }

    .r26-cover-issue {
      margin: 0;
      font-size: 2.1cqw;
    }

    .r26-cover-number {
      grid-column: 7 / 14;
      grid-row: 2 / 4;
      align-self: end;
      flex-direction: column;
      align-items: flex-end;
      gap: 0;
      margin-right: -6cqw;
      margin-bottom: -4.5cqw;
      z-index: 0;
    }

    .r26-cover-number-value {
      font-size: 33cqw;
      line-height: 0.78;
    }

    .r26-cover-number-unit {
      margin-right: 7cqw;
      font-size: 2.6cqw;
    }

    .r26-cover-lines {
      grid-column: 1 / 8;
      grid-row: 2;
      align-self: center;
      gap: 1.6cqw;
      z-index: 1;
    }

    .r26-cover-line {
      gap: 0.3cqw;
    }

    .r26-cover-kicker {
      font-size: 1.25cqw;
    }

    .r26-cover-tags {
      font-size: 4.4cqw;
    }

    .r26-cover-popular {
      max-width: 48cqw;
      font-size: 2.1cqw;
    }

    .r26-cover-facts {
      gap: 0.4cqw 2.4cqw;
      font-size: 2.2cqw;
    }

    .r26-cover-chart {
      grid-column: 1 / 5;
      grid-row: 3;
      z-index: 1;
      gap: 0.5cqw;
    }

    .r26-cover-bars {
      height: 6cqw;
      gap: 0.4cqw;
      border-bottom-width: 0.2cqw;
    }
  }
</style>
