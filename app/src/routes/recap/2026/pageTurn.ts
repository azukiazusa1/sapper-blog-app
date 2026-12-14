import type { Action } from "svelte/action";

/**
 * 紙らしく動かすための飾り。要素の見た目を横長の帯に切り分けてつなぎ、帯ごとに角度を変えて紙をしならせる。
 * 帯は複製で、本物の要素は動きの間も透明なまま操作できる。
 *
 * - place: 手に持った紙を机に置く。空気に乗って少し滑りながら下り、真ん中から着いて、上下の端が最後に沈む（特集のページ）。
 *   source があれば、ラックの段からその紙を引き抜き、持ち上げてそこから置く
 * - lift: 紙の下端をつまんで持ち上げ、上へめくって持ち去る（表紙の上の遊び紙）
 */
/** ラックの中で紙があった場所 */
export interface PullSource {
  /** 紙の左上。文書の座標（px） */
  left: number;
  top: number;
  /** 段の前板に隠れず見えていた高さ（px）。これより下は引き抜くまで見えない */
  visible: number;
  /** ラックの紙の見た目の複製。引き抜き始めに本物の紙へ移り変わる */
  copy: HTMLElement;
}

export interface PageTurnOptions {
  motion: "place" | "lift";
  /** 動き始めるまでの遅れ（秒） */
  delay?: number;
  /** false のあいだは止めておき、true になったら動かす */
  start?: boolean;
  /** place で、紙が滑ってくる向き。-1 は左から、1 は右から */
  from?: -1 | 1;
  /** place で、紙を引き抜くラックの場所 */
  source?: PullSource;
  /** 一括表示では最初の紙の位置から続けて配る */
  dealFrom?: HTMLElement;
  /** lift で見える紙の裏面の色 */
  back?: string;
  /** 紙を切り分ける帯の数。多いほどなめらかにしなるが、要素の複製が増える */
  strips?: number;
  onfinish?: () => void;
}

const DEFAULT_STRIPS = 18;
const SAMPLES = 60;
const PERSPECTIVE = "2400px";

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const easeOutCubic = (u: number) => 1 - (1 - clamp(u)) ** 3;
const easeInCubic = (u: number) => clamp(u) ** 3;
const easeInOutSine = (u: number) => (1 - Math.cos(clamp(u) * Math.PI)) / 2;

/** 光に対して傾いた面ほど暗くする */
const shadeOf = (angle: number, strength = 0.3) =>
  Math.min(strength, strength * (1 - Math.cos((angle * Math.PI) / 180)) * 4);

/** transform の行列から、Z 軸まわりの傾き（度）を読む */
const tiltOf = (transform: string) => {
  const match = /^matrix\(([^,]+),\s*([^,]+)/.exec(transform);
  if (!match) return 0;
  return (Math.atan2(Number(match[2]), Number(match[1])) * 180) / Math.PI;
};

const div = (style: Partial<CSSStyleDeclaration>) => {
  const el = document.createElement("div");
  Object.assign(el.style, style);
  return el;
};

// ---- place: 机に置く --------------------------------------------------------

const PLACE = {
  duration: 1.4,
  /** 真ん中が机に着く時点（全体に対する割合） */
  touch: 0.5,
  /** 持ち上げている高さの分だけ大きく見せる */
  scale: 0.05,
  /** 滑ってくる距離（px） */
  glideX: 40,
  glideY: -32,
  /** 置くときの紙の向きのずれ（度） */
  spin: 3,
  /** 空気に押されて上下の端が持ち上がる角度（度） */
  edge: 16,
};

const PULL = {
  /** 段から引き抜いて持ち上げるまでの秒数。初めは机に沿って平らに滑り、抜けるころに浮く */
  out: 0.7,
  /** 持ち上げてから、置く場所の真上へ動き終えるまでの秒数 */
  carry: 0.5,
  /** ラックの紙の見た目が消えるまでの秒数 */
  fade: 0.15,
};

/** ラックから引き抜き、中央が机に着くまでの秒数 */
export const placeTouchSeconds = PLACE.duration * PLACE.touch;
export const touchSeconds = PULL.out + placeTouchSeconds;
export const dealSeconds = 0.68;
export const dealInterval = 0.125;

/** 上下の端の持ち上がり。下りるあいだは空気に押されて反り、着いたあとは小さく波打って沈む */
const edgeLift = (u: number) => {
  const x = clamp(u);
  if (x < PLACE.touch) return PLACE.edge * (0.55 + 0.45 * (x / PLACE.touch));
  const v = (x - PLACE.touch) / (1 - PLACE.touch);
  return PLACE.edge * (1 - v) ** 2 * (0.5 + 0.5 * Math.cos(3 * Math.PI * v));
};

/** 机からの高さ（1 から 0）。空気に乗るので、机に近づくほどゆっくりになる */
const heightOf = (u: number) => {
  const x = clamp(u / PLACE.touch);
  return (1 - x) ** 2;
};

// ---- lift: 持ち上げて持ち去る -------------------------------------------------

const LIFT = {
  /** 1 本の帯が回り切る秒数 */
  turn: 1.35,
  /** 下端と上端の帯の遅れ（秒）。大きいほど紙がしなる */
  spread: 0.32,
};

/** ゆっくり持ち上がり、勢いがついて向こうへ倒れる */
const liftAngle = (u: number) => (178 * (1 - Math.cos(clamp(u) * Math.PI))) / 2;

export const pageTurn: Action<HTMLElement, PageTurnOptions> = (
  node,
  initial,
) => {
  let options = initial;
  let started = false;
  let overlay: HTMLElement | null = null;
  let animations: Animation[] = [];

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const cleanup = () => {
    animations.forEach((animation) => animation.cancel());
    animations = [];
    overlay?.remove();
    overlay = null;
    node.style.opacity = "";
  };

  /** 紙の帯 i 枚目に見える部分の複製 */
  const copyOf = (i: number, strip: number, width: number, height: number) => {
    const copy = node.cloneNode(true) as HTMLElement;
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    copy.inert = true;
    Object.assign(copy.style, {
      position: "absolute",
      left: "0",
      top: `${-i * strip}px`,
      width: `${width}px`,
      height: `${height}px`,
      margin: "0",
      transform: "none",
      boxShadow: "none",
      opacity: "1",
    });
    return copy;
  };

  /**
   * 帯をつなぐ。down は上端を軸に下へ、up は下端を軸に上へ伸びる。
   * 帯は入れ子なので、回す角度はひとつ内側の帯との差になる。
   */
  const chain = (
    host: HTMLElement,
    indices: number[],
    way: "down" | "up",
    size: { width: number; height: number; strip: number; count: number },
    back?: string,
  ) => {
    const { width, height, strip, count } = size;
    return indices.map((index, k) => {
      const band = div({
        position: "absolute",
        left: "0",
        top:
          k === 0
            ? `${index * strip}px`
            : way === "down"
              ? `${strip}px`
              : `${-strip}px`,
        width: `${width}px`,
        // いちばん下の帯は、割り切れなかった残りの高さも受け持つ
        height: `${index === count - 1 ? height - index * strip : strip}px`,
        transformOrigin: way === "down" ? "50% 0" : "50% 100%",
        transformStyle: "preserve-3d",
      });
      // 帯の継ぎ目に隙間が見えないよう 2px 重ねる
      // 上へ伸びる帯は、真ん中で下へ伸びる帯との継ぎ目もふさぐ
      const overlap = way === "down" ? "0 0 -2px 0" : "-2px 0 -1px 0";
      const front = div({
        position: "absolute",
        inset: overlap,
        overflow: "hidden",
        backfaceVisibility: "hidden",
      });
      const copy = copyOf(index, strip, width, height);
      if (way === "up") copy.style.top = `${-index * strip + 2}px`;
      const shade = div({
        position: "absolute",
        inset: "0",
        background: "#000",
        opacity: "0",
      });
      front.append(copy, shade);
      band.append(front);

      let backShade: HTMLElement | null = null;
      if (back) {
        const face = div({
          position: "absolute",
          inset: overlap,
          backfaceVisibility: "hidden",
          transform: "rotateX(180deg)",
          backgroundColor: back,
          backgroundImage: "var(--r26-noise)",
        });
        backShade = div({
          position: "absolute",
          inset: "0",
          background: "#000",
          opacity: "0",
        });
        face.append(backShade);
        band.append(face);
      }

      host.append(band);
      host = band;
      return { band, shade, backShade };
    });
  };

  const overlayFor = (computed: CSSStyleDeclaration, origin: string) => {
    const el = div({
      position: "absolute",
      left: `${node.offsetLeft}px`,
      top: `${node.offsetTop}px`,
      width: `${node.offsetWidth}px`,
      height: `${node.offsetHeight}px`,
      pointerEvents: "none",
      perspective: PERSPECTIVE,
      perspectiveOrigin: origin,
      transform: computed.transform === "none" ? "" : computed.transform,
      transformOrigin: computed.transformOrigin,
      zIndex: "1",
    });
    el.setAttribute("aria-hidden", "true");
    return el;
  };

  // 一括表示では帯に切り分けず、実物の紙を交互に振りながら配る。
  // 同じ束から出たように見せつつ、遠い紙が画面を高速で横切るのを避ける。
  const deal = (parent: HTMLElement, first: HTMLElement, delay: number) => {
    const side = options.from ?? -1;
    const distance = parent.offsetTop - first.offsetTop;
    const y = Math.min(320, window.innerHeight * 0.4) - distance;
    // 遠い紙も画面の下端までは同じ速さで配り、画面外で所定の位置へ送る。
    const edge = window.innerHeight - distance;
    animations.push(
      node.animate(
        [
          {
            translate: `${-side * 18}% ${y}px`,
            rotate: `${-side * 9}deg`,
            scale: "0.92",
            opacity: 0,
          },
          { opacity: 1, offset: 0.12 },
          {
            translate: `${-side * 5}% ${edge < 0 ? edge : y * 0.15}px`,
            rotate: `${-side * 2}deg`,
            offset: 0.5,
            easing: "ease-out",
          },
          {
            translate: "0 -6px",
            rotate: `${side * 0.6}deg`,
            scale: "1.01",
            offset: 0.72,
          },
          { translate: "0 0", rotate: "0deg", scale: "1", opacity: 1 },
        ],
        {
          duration: dealSeconds * 1000,
          delay: delay * 1000,
          easing: "linear",
          fill: "both",
        },
      ),
    );
  };

  const place = (parent: HTMLElement, delay: number) => {
    const count = options.strips ?? DEFAULT_STRIPS;
    const from = options.from ?? -1;
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    // 帯の高さを整数にそろえ、複製の位置が画素の途中にずれて継ぎ目が見えないようにする
    const strip = Math.floor(height / count);
    const computed = getComputedStyle(node);
    const size = { width, height, strip, count };

    overlay = overlayFor(computed, "50% 50%");
    const source = options.source;
    // 引き抜くときは、着地したときの傾きも紙の回転で表す
    const tilt = source ? tiltOf(computed.transform) : 0;
    if (source) overlay.style.transform = "none";

    // 机に落ちる影。紙が高いうちは大きくぼけて薄く、着くと紙の影に締まる
    const cast = div({ position: "absolute", inset: "0" });
    const paper = div({
      position: "absolute",
      inset: "0",
      transformStyle: "preserve-3d",
    });
    overlay.append(cast, paper);
    if (source) {
      Object.assign(source.copy.style, {
        position: "absolute",
        left: "0",
        top: "0",
        transform: "translateZ(1px)",
      });
      paper.append(source.copy);
    }

    // 真ん中の帯から上下へつなぐ
    const middle = Math.floor(count / 2);
    const lower = chain(
      paper,
      Array.from({ length: count - middle }, (_, k) => middle + k),
      "down",
      size,
    );
    const upper = chain(
      paper,
      Array.from({ length: middle }, (_, k) => middle - 1 - k),
      "up",
      size,
    );

    parent.append(overlay);
    node.style.opacity = "0";

    const duration = source ? PULL.out + PLACE.duration : PLACE.duration;
    const timing: KeyframeAnimationOptions = {
      duration: duration * 1000,
      delay: delay * 1000,
      fill: "both",
      easing: "linear",
    };
    const us = Array.from({ length: SAMPLES + 1 }, (_, k) => k / SAMPLES);

    // 引き抜く（pull が 0 から 1）→ 置く（v が 0 から 1）
    const phase = (u: number) => {
      if (!source) return { t: u * duration, pull: 1, v: u };
      const t = u * duration;
      return {
        t,
        pull: clamp(t / PULL.out),
        v: clamp((t - PULL.out) / PLACE.duration),
      };
    };
    const heightAt = (u: number) => {
      const { t, pull, v } = phase(u);
      return source && t < PULL.out ? easeInCubic(pull) : heightOf(v);
    };

    // 真ん中から k 本目の帯の、紙の平面に対する角度。真ん中は平らで、端ほど大きく、少し遅れて沈む
    // ラックの中では平らで、持ち上げるにつれて端が反る
    const bend = (k: number, half: number, u: number, sign: number) => {
      const { pull, v } = phase(u);
      return (
        edgeLift(v - (k / half) * (0.08 + sign * from * 0.04)) *
        (1 + sign * from * 0.16) *
        easeInCubic(pull) *
        (k / (half - 1)) ** 1.6
      );
    };

    const animateChain = (bands: ReturnType<typeof chain>, sign: 1 | -1) => {
      const half = bands.length;
      bands.forEach(({ band, shade }, k) => {
        const angles = us.map((u) => bend(k, half, u, sign));
        const inner = us.map((u) => (k === 0 ? 0 : bend(k - 1, half, u, sign)));
        animations.push(
          band.animate(
            angles.map((a, s) => ({
              transform: `rotateX(${sign * (a - inner[s])}deg)`,
            })),
            timing,
          ),
          shade.animate(
            angles.map((a) => ({
              opacity: shadeOf(a, sign === 1 ? 0.12 : 0.2),
            })),
            timing,
          ),
        );
      });
    };
    animateChain(lower, 1);
    animateChain(upper, -1);

    // 紙の位置と向き。引き抜くときはラックの段の位置から、そうでなければ少し脇から滑ってくる
    const start = source
      ? (() => {
          const box = parent.getBoundingClientRect();
          return {
            x: source.left - (box.left + window.scrollX + node.offsetLeft),
            y: source.top - (box.top + window.scrollY + node.offsetTop),
          };
        })()
      : { x: from * PLACE.glideX, y: PLACE.glideY };
    const pose = (u: number) => {
      if (!source) {
        const rest = 1 - easeOutCubic(u);
        return {
          x: start.x * rest,
          y: start.y * rest,
          rotate: -from * PLACE.spin * rest,
        };
      }
      const moved = easeInOutSine(phase(u).t / (PULL.out + PULL.carry));
      return {
        x: start.x * (1 - moved),
        y: start.y * (1 - moved),
        rotate: tilt * moved,
      };
    };
    animations.push(
      paper.animate(
        us.map((u) => {
          const { x, y, rotate } = pose(u);
          return {
            translate: `${x}px ${y}px`,
            rotate: `${rotate}deg`,
            // 中心を通る縦軸を傾け、左右の角が同時に着かないようにする。
            transform: `rotateY(${from * 3.2 * heightAt(u)}deg)`,
            scale: `${1 + PLACE.scale * heightAt(u)}`,
          };
        }),
        timing,
      ),
      cast.animate(
        us.map((u) => {
          const lift = heightAt(u);
          const { x, y, rotate } = pose(u);
          return {
            translate: `${x + 18 * lift}px ${y + 40 * lift}px`,
            rotate: `${rotate}deg`,
            boxShadow:
              lift > 0
                ? // 紙の影（recap2026.css の .r26-paper）を、高さの分だけ遠く大きくぼかす
                  `0 1px 1px rgb(40 30 20 / ${0.12 * (1 - lift)}), ` +
                  `0 ${10 + 30 * lift}px ${24 + 40 * lift}px -6px rgb(40 30 20 / ${0.28 - 0.12 * lift}), ` +
                  `0 ${30 + 40 * lift}px ${60 + 50 * lift}px -20px rgb(40 30 20 / ${0.3 - 0.12 * lift})`
                : computed.boxShadow,
          };
        }),
        timing,
      ),
    );

    if (!source) {
      animations.push(
        overlay.animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1 }],
          timing,
        ),
      );
      return;
    }

    // 段の前板より下は見えない。ラックは動かないので、紙は前板の縁から抜け出てくる
    const covered = start.y + source.visible;
    // 隠すのはラックの幅の中だけ。ラックの横に出た部分は机の上にあるので見える
    const left = start.x;
    const right = start.x + source.copy.offsetWidth;
    const far = Math.max(width, height) * 4;
    overlay.style.clipPath = `polygon(${[
      [-far, -far],
      [far, -far],
      [far, far],
      [right, far],
      [right, covered],
      [left, covered],
      [left, far],
      [-far, far],
    ]
      .map(([x, y]) => `${x}px ${y}px`)
      .join(", ")})`;
    animations.push(
      // ラックの紙の見た目から、本物の紙の見た目へ移る。
      // 二つの見た目が重なると文字がだぶって見えるので、引き抜き始めの短いあいだに済ませる
      source.copy.animate(
        us.map((u) => ({
          opacity: 1 - easeInOutSine(phase(u).t / PULL.fade),
        })),
        timing,
      ),
    );
  };

  const lift = (parent: HTMLElement, delay: number) => {
    const count = options.strips ?? DEFAULT_STRIPS;
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    // 帯の高さを整数にそろえ、複製の位置が画素の途中にずれて継ぎ目が見えないようにする
    const strip = Math.floor(height / count);
    const lag = LIFT.spread / (count - 1);
    const computed = getComputedStyle(node);

    overlay = overlayFor(computed, "50% 0%");
    const bands = chain(
      overlay,
      Array.from({ length: count }, (_, i) => i),
      "down",
      { width, height, strip, count },
      options.back ?? "var(--r26-paper)",
    );
    parent.append(overlay);
    node.style.opacity = "0";

    const duration = LIFT.turn + (count - 1) * lag;
    // 帯 i の紙全体に対する角度。つまんだ下端から先に持ち上がる
    const angle = (i: number, t: number) =>
      liftAngle((t - (count - 1 - i) * lag) / LIFT.turn);

    const timing: KeyframeAnimationOptions = {
      duration: duration * 1000,
      delay: delay * 1000,
      fill: "both",
      easing: "linear",
    };
    const times = Array.from(
      { length: SAMPLES + 1 },
      (_, k) => (k / SAMPLES) * duration,
    );

    bands.forEach(({ band, shade, backShade }, i) => {
      const angles = times.map((t) => angle(i, t));
      const inner = times.map((t) => (i === 0 ? 0 : angle(i - 1, t)));
      animations.push(
        band.animate(
          angles.map((a, k) => ({ transform: `rotateX(${a - inner[k]}deg)` })),
          timing,
        ),
        shade.animate(
          angles.map((a) => ({ opacity: a < 90 ? shadeOf(a, 0.3) : 0.3 })),
          timing,
        ),
      );
      if (backShade) {
        animations.push(
          backShade.animate(
            angles.map((a) => ({
              opacity: a > 90 ? shadeOf(180 - a, 0.3) : 0.3,
            })),
            timing,
          ),
        );
      }
    });

    // 下の文字が透けないよう、不透明なまま画面の上へ持ち去る。
    animations.push(
      overlay.animate(
        [
          { translate: "0 0" },
          { translate: "0 0", offset: 0.5, easing: "ease-in" },
          { translate: "0 -100vh" },
        ],
        timing,
      ),
    );
  };

  const run = () => {
    started = true;
    const parent = node.parentElement;
    if (reduced || !parent) {
      options.onfinish?.();
      return;
    }
    const delay = options.delay ?? 0;
    if (options.dealFrom) deal(parent, options.dealFrom, delay);
    else if (options.motion === "place") place(parent, delay);
    else lift(parent, delay);

    animations[0].finished
      .then(() => {
        cleanup();
        options.onfinish?.();
      })
      .catch(() => {
        // 途中で取り消したときは何もしない
      });
  };

  if (initial.start ?? true) run();

  return {
    update(next) {
      options = next;
      if (!started && (next.start ?? true)) run();
    },
    destroy: cleanup,
  };
};
