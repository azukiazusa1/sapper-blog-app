<script lang="ts">
  import "./recap2026.css";
  import { onMount, tick, type Component } from "svelte";
  import { m } from "$paraglide/messages";
  import { getLocale, localizeHref } from "$paraglide/runtime";
  import Ogp from "../../../components/Ogp.svelte";
  import { RECAP_2026_BANNER_KEY } from "#lib/recapAnnouncement.js";
  import Contents from "./Contents.svelte";
  import Rack from "./Rack.svelte";
  import Paper from "./Paper.svelte";
  import Cover from "./Cover.svelte";
  import LastPage from "./LastPage.svelte";
  import ShareRow from "./ShareRow.svelte";
  import {
    pageTurn,
    placeTouchSeconds,
    touchSeconds,
    dealSeconds,
    dealInterval,
    type PullSource,
  } from "./pageTurn";
  import { features, type FeatureId } from "./Data2026";
  import { featureNumber, featurePage, featureQuestion } from "./featureText";
  import CountFeature from "./features/CountFeature.svelte";
  import TagsFeature from "./features/TagsFeature.svelte";
  import PopularFeature from "./features/PopularFeature.svelte";
  import TalksFeature from "./features/TalksFeature.svelte";
  import QuizFeature from "./features/QuizFeature.svelte";
  import MonthlyFeature from "./features/MonthlyFeature.svelte";

  const bodies: Record<FeatureId, Component> = {
    count: CountFeature,
    tags: TagsFeature,
    popular: PopularFeature,
    talks: TalksFeature,
    quiz: QuizFeature,
    monthly: MonthlyFeature,
  };

  const locale = getLocale() === "en" ? "en" : "ja";
  const title = "azukiazusa.dev 2026 Recap";
  const url = `https://azukiazusa.dev${localizeHref("/recap/2026/")}`;
  const ogpImage = `https://azukiazusa.dev/recap/2026/ogp-${locale}.png`;

  /** 着地した順の特集 */
  let landed = $state<FeatureId[]>([]);
  /** 紙が動き始めるまでの遅れ（秒） */
  let delays = $state<Partial<Record<FeatureId, number>>>({});
  // ラックの中で紙があった場所。紙の複製（DOM）を持つので、深い追跡はしない
  let sources = $state.raw<Partial<Record<FeatureId, PullSource>>>({});
  /** 引き抜く準備ができた紙 */
  let ready = $state<Partial<Record<FeatureId, boolean>>>({});
  let rack = $state<ReturnType<typeof Rack> | null>(null);
  /** 最後の紙を引き抜き終えるまでは、空になったラックも机に残す */
  let rackOpen = $state(true);
  let headings = $state<Partial<Record<FeatureId, HTMLHeadingElement | null>>>(
    {},
  );
  let coverHeading = $state<HTMLHeadingElement | null>(null);
  let coverVisible = $state(false);
  let flapTurned = $state(false);
  let coverEl = $state<HTMLElement | null>(null);

  const complete = $derived(landed.length === features.length);

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let dealFrom = $state<HTMLElement>();
  let dealt = $state<FeatureId[]>([]);
  let pending = 0;
  let stopScroll: (() => void) | undefined;

  // 最後の紙が落ち着いたらラックを片付けて、表紙を見せる。
  const settled = async () => {
    pending--;
    if (pending || !complete) return;
    if (!reducedMotion()) await rack?.putAway();
    rackOpen = false;
  };

  const easeInOutCubic = (u: number) =>
    u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;

  /**
   * 画面を y までゆっくり送る。ブラウザの smooth は動き出しが速く、紙を引き抜いた直後に
   * 画面が跳ねて見えるので、ゆっくり動き出してゆっくり止まる送り方を自前でする。
   * 読み手がスクロールしたら、そちらを優先して止める
   */
  const glideTo = (y: number, duration: number, delay: number) => {
    const from = window.scrollY;
    const started = performance.now() + delay;
    let frame = 0;
    const stop = () => {
      stopScroll = undefined;
      cancelAnimationFrame(frame);
      ["wheel", "pointerdown", "keydown"].forEach((type) =>
        window.removeEventListener(type, stop),
      );
    };
    ["wheel", "pointerdown", "keydown"].forEach((type) =>
      window.addEventListener(type, stop, { passive: true }),
    );
    stopScroll = stop;
    const step = (now: number) => {
      if (now < started) {
        frame = requestAnimationFrame(step);
        return;
      }
      const u = Math.min((now - started) / duration, 1);
      window.scrollTo({
        top: from + (y - from) * easeInOutCubic(u),
        behavior: "instant",
      });
      if (u < 1) frame = requestAnimationFrame(step);
      else stop();
    };
    frame = requestAnimationFrame(step);
  };

  // 見出しへフォーカスを移し、紙が置かれる位置を画面に入れる
  const focusHeading = (
    el: HTMLElement | null | undefined,
    motion?: "pull" | "deal" | "contents",
  ) => {
    stopScroll?.();
    if (!el) return;
    el.focus({ preventScroll: true });
    // 動いている紙は transform でずれているので、動かない外枠を基準にする
    const anchor = el.closest<HTMLElement>("[data-r26-anchor]");
    if (!anchor) return;
    if (!motion || reducedMotion()) {
      anchor.scrollIntoView({
        behavior: reducedMotion() ? "instant" : "smooth",
        block: "start",
      });
      return;
    }
    const margin = parseFloat(getComputedStyle(anchor).scrollMarginTop) || 0;
    const top = anchor.getBoundingClientRect().top + window.scrollY - margin;
    // 紙より少し遅れて追いかけ、中央が机に触れる前に止まる。
    if (motion === "pull") glideTo(top, touchSeconds * 1000 - 280, 180);
    else if (motion === "contents")
      glideTo(top, placeTouchSeconds * 1000 - 100, 0);
    else glideTo(top, dealSeconds * 1000 * 0.7, 0);
  };

  // 目次からは紙を置く位置へ直接移動する。ラックの見切れ具合には依存しない。
  const select = async (id: FeatureId) => {
    if (landed.includes(id)) {
      focusHeading(headings[id]);
      return;
    }
    pending++;
    ready[id] = true;
    landed.push(id);
    await tick();
    focusHeading(headings[id], "contents");
  };

  // ラックを直接操作したときだけ、その段を起点に引き抜く。
  const pull = async (id: FeatureId) => {
    if (landed.includes(id)) return;
    const source = rack?.sourceOf(id);
    const before = rack?.box();
    pending++;
    landed.push(id);
    await tick();
    // 紙を差し込んだぶんラックは下にずれる。画面も同じだけ送り、ラックが止まって見えるようにする
    const after = rack?.box();
    const shift = before && after ? after.top - before.top : 0;
    if (shift) window.scrollBy({ top: shift, behavior: "instant" });
    if (source) {
      sources = { ...sources, [id]: { ...source, top: source.top + shift } };
    }
    ready[id] = true;
    await tick();
    focusHeading(headings[id], "pull");
  };

  // 一度に誌面の高さを確定し、画面は最初の一枚だけを追う。
  const showAll = async () => {
    const rest = features
      .map(({ id }) => id)
      .filter((id) => !landed.includes(id));
    if (!rest.length) return;
    pending += rest.length;
    dealt = rest;
    landed.push(...rest);
    await tick();
    dealFrom =
      headings[rest[0]]?.closest<HTMLElement>("[data-r26-anchor]") ?? undefined;
    rest.forEach((id, i) => {
      delays[id] = i * dealInterval;
      ready[id] = true;
    });
    await tick();
    focusHeading(headings[rest[0]], "deal");
  };

  // 表紙は画面に入ってから遊び紙をめくる
  $effect(() => {
    if (!coverEl || rackOpen) return;
    const threshold = Math.min(
      0.55,
      (window.innerHeight * 0.55) / coverEl.offsetHeight,
    );
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= threshold) {
          coverVisible = true;
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(coverEl);
    return () => observer.disconnect();
  });

  onMount(() => {
    // このページを開いたら、サイトのお知らせはもう出さない
    localStorage.setItem(RECAP_2026_BANNER_KEY, "true");
    return () => stopScroll?.();
  });
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={m.recap2026MetaDescription()} />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link
    rel="preconnect"
    href="https://fonts.gstatic.com"
    crossorigin="anonymous"
  />
  <link
    href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,900&family=Shippori+Mincho:wght@600;800&family=Zen+Kurenaido&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<Ogp
  {title}
  {url}
  locale={locale === "en" ? "en_US" : "ja_JP"}
  type="website"
  description={m.recap2026MetaDescription()}
  image={ogpImage}
/>

<div
  class="recap26 r26-desk min-h-screen overflow-x-clip px-4 py-10 sm:px-8 sm:py-16"
>
  <!-- 目次 -->
  <section
    class="r26-paper mx-auto w-[min(48rem,100%)] overflow-hidden px-6 pt-6 pb-10 sm:px-12 sm:pt-8"
    aria-labelledby="r26-contents-title"
  >
    <header
      class="r26-rule flex items-baseline justify-between border-b-4 border-double pb-3"
    >
      <span class="r26-serif text-sm italic">azukiazusa.dev</span>
      <span class="r26-serif text-sm">Vol. 2026</span>
    </header>

    <div class="relative grid grid-cols-12">
      <!-- 号数を右端で裁ち落とす -->
      <p
        aria-hidden="true"
        class="r26-serif r26-vermilion pointer-events-none absolute -top-6 -right-[16%] text-[9rem] leading-none font-black select-none sm:-top-10 sm:text-[14rem]"
      >
        26
      </p>
      <h1
        class="r26-mincho relative col-span-12 mt-8 text-4xl leading-tight font-extrabold sm:col-span-9 sm:text-6xl"
      >
        {m.recap2026IssueName()}
      </h1>
      <p
        class="r26-serif relative col-span-12 mt-2 text-lg italic sm:col-span-8"
      >
        azukiazusa.dev 2026 Recap
      </p>
    </div>

    <h2
      id="r26-contents-title"
      class="r26-serif r26-vermilion-text mt-10 text-sm font-black tracking-[0.3em]"
    >
      {m.recap2026ContentsLabel()}
    </h2>
    <div class="r26-rule mt-4 border-t-2">
      <Contents shown={landed} onselect={select} />
    </div>
    {#if !complete}
      <div class="mt-6 flex justify-end">
        <button
          type="button"
          class="r26-mincho r26-link font-bold"
          onclick={showAll}
        >
          {m.recap2026ShowAll()}
        </button>
      </div>
    {/if}
  </section>

  <!-- 届いた特集 -->
  {#if landed.length > 0}
    <div class="mx-auto mt-16 max-w-6xl">
      {#each landed as id, order (id)}
        {@const Body = bodies[id]}
        <Paper
          {id}
          {order}
          page={featurePage(id)}
          number={featureNumber(id)}
          title={featureQuestion(id)}
          delay={delays[id] ?? 0}
          source={sources[id]}
          dealFrom={dealt.includes(id) ? dealFrom : undefined}
          onfinish={settled}
          start={ready[id] ?? false}
          bind:heading={headings[id]}
        >
          <Body />
        </Paper>
      {/each}
    </div>
  {/if}

  <!-- まだ読んでいない特集を差したラック。選んだ紙はここから引き抜かれる -->
  {#if rackOpen}
    <Rack bind:this={rack} shown={landed} onselect={pull} />
  {/if}

  <!-- 表紙とあとがき -->
  {#if complete}
    <div class="mx-auto mt-24 max-w-6xl" bind:this={coverEl} data-r26-anchor>
      <div class="relative" class:r26-reveal={coverVisible}>
        <Cover bind:heading={coverHeading} />
        {#if !flapTurned}
          <!-- 表紙の上の遊び紙。表紙が画面に入ると、下端から持ち上がってめくれる -->
          <div
            aria-hidden="true"
            class="r26-flap absolute inset-0 flex flex-col justify-between p-8"
            style:background-color="var(--r26-vermilion)"
            style:background-image="var(--r26-noise)"
            style:color="var(--r26-paper)"
            use:pageTurn={{
              motion: "lift",
              start: coverVisible,
              delay: 0.38,
              back: "var(--r26-vermilion)",
              strips: 28,
              onfinish: () => (flapTurned = true),
            }}
          >
            <span class="r26-serif text-2xl italic">azukiazusa.dev</span>
            <span class="r26-mincho text-4xl font-extrabold sm:text-6xl"
              >{m.recap2026IssueName()}</span
            >
          </div>
        {/if}
      </div>
    </div>

    <LastPage
      labelledby="r26-thanks-title"
      showThrough={m.recap2026ThanksTitle()}
    >
      <h2
        id="r26-thanks-title"
        class="r26-mincho text-3xl font-extrabold sm:text-4xl"
      >
        {m.recap2026ThanksTitle()}
      </h2>
      <p class="r26-muted mt-3">{m.recap2026ThanksBody()}</p>
      <div class="mt-8 flex flex-col items-center gap-4">
        <p
          class="r26-serif r26-vermilion-text text-sm font-black tracking-[0.3em]"
        >
          {m.recap2026Share()}
        </p>
        <ShareRow
          {url}
          text={title}
          image="/recap/2026/ogp-{locale}.png"
          imageName="azukiazusa-dev-2026-recap-{locale}.png"
        />
      </div>
      <p class="mt-10 text-sm">
        <a class="r26-link" href={localizeHref("/recap/")}
          >{m.recap2026PastRecaps()}</a
        >
      </p>
    </LastPage>
  {/if}
</div>
