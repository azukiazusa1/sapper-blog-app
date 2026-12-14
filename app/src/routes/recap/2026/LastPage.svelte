<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import { m } from "$paraglide/messages";
  import { getLocale } from "$paraglide/runtime";
  import { recap2026 } from "./Data2026";

  import { Peel, type Point } from "./peel";

  // 誌面の最後の紙。右下の折れた角をつまんでめくると、裏面に奥付が刷ってある（隠し要素）
  // ポーカーの絞りのように角を引いてめくり、十分めくって離すと、その向きのまま紙が裏返る。
  // 裏返った紙は少しずれて着くので、元の位置へ戻す。キーボードでは Enter で角から裏返す
  interface Props {
    /** 表面の見出しの id */
    labelledby: string;
    /** 裏面に裏写りさせる表面の見出し */
    showThrough: string;
    children: Snippet;
  }

  let { labelledby, showThrough, children }: Props = $props();

  let flipped = $state(false);
  let turning = $state(false);
  let peeling = $state(false);
  let sheet = $state<HTMLElement | null>(null);
  let host = $state<HTMLElement | null>(null);
  let front = $state<HTMLElement | null>(null);
  let back = $state<HTMLElement | null>(null);
  let ear = $state<HTMLElement | null>(null);

  const locale = getLocale() === "en" ? "en" : "ja";
  const format = (value: number) => value.toLocaleString(locale);

  const reduced = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** これ以上めくって離すと裏返る */
  const FLIP_AT = 0.3;
  /** 離してから紙が裏返りきるまで（ms） */
  const TURN_MS = 480;
  /** 裏返って着いた紙を、元の位置へ戻すまで（ms） */
  const SETTLE_MS = 650;

  const easeOutCubic = (u: number) => 1 - (1 - u) ** 3;
  /** 指を離したときの勢いを保ったまま送る */
  const easeOutQuad = (u: number) => 1 - (1 - u) ** 2;

  let peel: Peel | null = null;
  let corner: Point = { x: 0, y: 0 };
  let rest: Point = { x: 0, y: 0 };
  let grab: { x: number; y: number; id: number } | null = null;
  let dragged = false;
  let frame = 0;

  const draw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => peel?.draw(corner));
  };

  const endPeel = () => {
    cancelAnimationFrame(frame);
    peel?.destroy();
    peel = null;
    peeling = false;
  };

  /** 角を target まで動かす。指を離したあとに戻すときや、つまむ合図、裏返すときに使う */
  const moveCorner = (
    target: Point,
    ms: number,
    done: () => void,
    ease = easeOutCubic,
  ) => {
    if (reduced()) {
      corner = target;
      done();
      return;
    }
    const from = { ...corner };
    const started = performance.now();
    const step = (now: number) => {
      const u = Math.min((now - started) / ms, 1);
      const e = ease(u);
      corner = {
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
      };
      peel?.draw(corner);
      if (u < 1) frame = requestAnimationFrame(step);
      else done();
    };
    frame = requestAnimationFrame(step);
  };

  /** 折れた角から、いま見えている面をめくり始める */
  const startPeel = () => {
    if (turning || peel || !host || !front || !back || !ear) return false;
    peel = flipped ? new Peel(host, back, front) : new Peel(host, front, back);
    rest = peel.rest(ear.offsetWidth);
    corner = rest;
    peel.draw(corner);
    peeling = true;
    return true;
  };

  const onpointerdown = (event: PointerEvent) => {
    if (!startPeel()) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    grab = { x: event.clientX, y: event.clientY, id: event.pointerId };
    dragged = false;
  };

  const onpointermove = (event: PointerEvent) => {
    if (!grab || !peel || event.pointerId !== grab.id) return;
    const dx = event.clientX - grab.x;
    const dy = event.clientY - grab.y;
    if (Math.hypot(dx, dy) > 4) dragged = true;
    // 角は紙の外へは引っぱれない。左上へは紙の 1/4 まで
    corner = {
      x: Math.min(Math.max(rest.x + dx, -peel.width / 4), peel.width),
      y: Math.min(Math.max(rest.y + dy, -peel.height / 4), peel.height),
    };
    draw();
  };

  const onpointerup = (event: PointerEvent) => {
    if (!grab || !peel || event.pointerId !== grab.id) return;
    grab = null;
    if (!dragged) {
      // 押しただけなら、角を少し持ち上げて戻し、めくれることを伝える
      const lifted = { x: rest.x - 36, y: rest.y - 28 };
      moveCorner(lifted, 260, () => moveCorner(rest, 420, endPeel));
      return;
    }
    if (peel.progress(corner) > FLIP_AT) {
      turnOver();
    } else {
      moveCorner(rest, 320, endPeel);
    }
  };

  const onpointercancel = () => {
    grab = null;
    if (peel) moveCorner(rest, 200, endPeel);
  };

  const onclick = (event: MouseEvent) => {
    // ポインターの操作は上で扱う。キーボードで押されたとき（detail が 0）だけ裏返す
    if (event.detail === 0) flip();
  };

  /**
   * めくりかけの角を同じ向きへ送り続けて紙を裏返す。
   * 裏返りきった紙は、折り目で返ったぶん回ってずれた所に着くので、そこから元の位置へ戻す
   */
  const turnOver = () => {
    const current = peel;
    if (!current || !sheet) return;
    turning = true;
    const target = current.turnedOver(corner);
    moveCorner(
      target,
      TURN_MS,
      async () => {
        const landed = current.matrix(target);
        // 裏返りきった瞬間に、本物の紙の面を入れ替える
        flipped = !flipped;
        await tick();
        endPeel();
        if (!landed || !sheet) {
          turning = false;
          return;
        }
        // 着いた位置 matrix(a, b, c, d, e, f) を、紙の中心まわりの回転と平行移動に直す
        const { a, b, c, d, e, f } = landed;
        const cx = current.width / 2;
        const cy = current.height / 2;
        const tx = e + a * cx + c * cy - cx;
        const ty = f + b * cx + d * cy - cy;
        const angle = (Math.atan2(b, a) * 180) / Math.PI;
        sheet
          .animate(
            [
              { translate: `${tx}px ${ty}px`, rotate: `${angle}deg` },
              { translate: "0px 0px", rotate: "0deg" },
            ],
            { duration: SETTLE_MS, easing: "cubic-bezier(0.25, 0.8, 0.3, 1)" },
          )
          .finished.then(() => (turning = false))
          .catch(() => (turning = false));
      },
      easeOutQuad,
    );
  };

  // キーボードでは、角を対角の向きへめくって裏返す
  const flip = () => {
    if (reduced()) {
      flipped = !flipped;
      return;
    }
    if (startPeel()) turnOver();
  };
</script>

<div class="r26-flip mx-auto mt-16 w-[min(40rem,100%)]" bind:this={host}>
  <div class="r26-flip-sheet" class:r26-flipped={flipped} bind:this={sheet}>
    <section
      class="r26-paper r26-flip-face px-6 py-10 text-center sm:px-10"
      aria-labelledby={labelledby}
      inert={flipped}
      bind:this={front}
    >
      {@render children()}
    </section>

    <section
      class="r26-paper r26-flip-face r26-flip-back flex flex-col px-6 py-10 sm:px-10"
      aria-labelledby="r26-colophon-title"
      inert={!flipped}
      bind:this={back}
    >
      <!-- 表面の見出しが薄く裏写りしている -->
      <p
        aria-hidden="true"
        class="r26-mincho -scale-x-100 text-center text-3xl font-extrabold opacity-[0.07] select-none sm:text-4xl"
      >
        {showThrough}
      </p>

      <div class="mt-auto pt-16">
        <div class="flex items-end justify-between gap-4">
          <div>
            <h2
              id="r26-colophon-title"
              class="r26-mincho r26-muted text-sm font-bold tracking-[0.3em]"
            >
              {m.recap2026ColophonTitle()}
            </h2>
            <p class="r26-mincho mt-1 text-xl font-extrabold">
              azukiazusa.dev {m.recap2026IssueName()}
            </p>
          </div>
          <!-- 検印。飾り -->
          <span
            aria-hidden="true"
            class="r26-serif r26-vermilion grid size-14 shrink-0 -rotate-6 place-items-center rounded-full border-2 border-current text-sm font-black italic opacity-80"
          >
            azu
          </span>
        </div>

        <dl
          class="r26-rule mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 border-y py-3 text-sm"
        >
          <dt class="r26-muted">{m.recap2026ColophonPublished()}</dt>
          <dd>{m.recap2026ColophonPublishedValue()}</dd>
          <dt class="r26-muted">{m.recap2026ColophonEditor()}</dt>
          <dd>azukiazusa</dd>
          <dt class="r26-muted">{m.recap2026ColophonContents()}</dt>
          <dd>
            {m.recap2026ColophonContentsValue({
              posts: format(recap2026.totalPosts),
              chars: format(recap2026.totalChars),
            })}
          </dd>
          <dt class="r26-muted">{m.recap2026ColophonPrice()}</dt>
          <dd>{m.recap2026ColophonPriceValue()}</dd>
        </dl>

        <p class="r26-muted mt-3 text-xs leading-relaxed">
          {m.recap2026ColophonMisprintBefore()}<a
            class="r26-link underline"
            href="https://github.com/azukiazusa1/sapper-blog-app/issues"
            >{m.recap2026ColophonMisprintLink()}</a
          >{m.recap2026ColophonMisprintAfter()}
        </p>
        <p class="r26-muted mt-1 text-xs leading-relaxed">
          {m.recap2026ColophonNext()}
        </p>
      </div>
    </section>
  </div>

  <!-- 右下の角が折れて、裏面が少し見えている。ここをつまんでめくる -->
  <button
    type="button"
    class="r26-dogear"
    bind:this={ear}
    class:r26-dogear-turning={turning || peeling}
    aria-pressed={flipped}
    aria-label={m.recap2026Flip()}
    {onclick}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    {onpointercancel}
  >
    <span class="r26-dogear-fold"><span></span></span>
  </button>
</div>
