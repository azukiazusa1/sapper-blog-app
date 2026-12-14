<script lang="ts">
  import { m } from "$paraglide/messages";
  import { features, type FeatureId } from "./Data2026";
  import { featureNumber, featureQuestion } from "./featureText";
  import type { PullSource } from "./pageTurn";

  // 机の上の段付きのラック。特集の紙が 1 段に 1 枚ずつ差してあり、上の端だけが見えている。
  // 選んだ紙はラックから引き抜かれ（pageTurn の source）、その段は空のまま残る。ラック自体は動かない
  interface Props {
    shown: FeatureId[];
    onselect: (id: FeatureId) => void;
  }

  let { shown, onselect }: Props = $props();

  let nav = $state<HTMLElement | null>(null);

  /** ラックの画面上の位置 */
  export const box = () => nav?.getBoundingClientRect();

  export const putAway = async () => {
    if (!nav) return;
    nav.style.overflow = "clip";
    const animation = nav.animate(
      [
        {
          height: `${nav.offsetHeight}px`,
          marginTop: getComputedStyle(nav).marginTop,
          opacity: 1,
          transform: "none",
        },
        {
          height: "0px",
          marginTop: "0px",
          opacity: 0,
          transform: "translateY(-2rem) scale(0.94)",
        },
      ],
      { duration: 420, easing: "ease-in-out", fill: "forwards" },
    );
    await animation.finished.catch(() => {});
  };

  /** ラックの中で id の紙がある位置と、その見た目の複製 */
  export const sourceOf = (id: FeatureId): PullSource | undefined => {
    const row = nav?.querySelector<HTMLElement>(`[data-r26-rack="${id}"]`);
    const sheet = row?.querySelector<HTMLElement>(".r26-rack-sheet");
    const lip = row?.querySelector<HTMLElement>(".r26-rack-lip");
    if (!sheet || !lip) return;
    const rect = sheet.getBoundingClientRect();
    const copy = sheet.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    copy.inert = true;
    Object.assign(copy.style, {
      width: `${rect.width}px`,
      margin: "0",
      translate: "none",
      boxShadow: "none",
      zIndex: "auto",
    });
    return {
      left: rect.left + window.scrollX,
      top: rect.top + window.scrollY,
      // 段の縁より下は隠れている
      visible: lip.getBoundingClientRect().top - rect.top,
      copy,
    };
  };
</script>

<nav
  class="mx-auto mt-16 w-[min(40rem,100%)]"
  aria-labelledby="r26-next-title"
  bind:this={nav}
>
  <h2 id="r26-next-title" class="sr-only">{m.recap2026NextFeatures()}</h2>
  <ol class="r26-rack">
    {#each features as feature, i (feature.id)}
      {@const pulled = shown.includes(feature.id)}
      <li data-r26-rack={feature.id} aria-hidden={pulled ? "true" : undefined}>
        <!-- 引き抜いたあとも段の高さを残す -->
        <div
          class="r26-paper r26-rack-sheet"
          class:r26-rack-pulled={pulled}
          style:z-index={2 * i + 1}
        >
          <button
            type="button"
            class="grid w-full grid-cols-[2.5rem_1fr_auto] items-baseline gap-3 px-6 py-4 text-left sm:grid-cols-[3.5rem_1fr_auto] sm:px-10"
            onclick={() => onselect(feature.id)}
          >
            <span
              class="r26-serif r26-vermilion-text text-xl font-black sm:text-2xl"
              aria-hidden="true"
            >
              {featureNumber(feature.id)}
            </span>
            <span class="r26-mincho text-lg font-bold sm:text-2xl">
              <span class="sr-only"
                >{m.recap2026FeatureLabel({
                  number: featureNumber(feature.id),
                })}</span
              >
              {featureQuestion(feature.id)}
            </span>
            <span class="r26-serif r26-muted text-sm">
              {m.recap2026Folio({ page: feature.page })}
            </span>
          </button>
        </div>
        <!-- 段の前板。紙の下の部分を隠す -->
        <div class="r26-rack-lip" style:z-index={2 * i + 2}></div>
      </li>
    {/each}
  </ol>
</nav>

<style>
  /* ラックは墨色の板でできている。紙の列より少し外へ張り出す */
  .r26-rack {
    --r26-rack-wood: #26211d;
    --r26-rack-edge: rgb(255 245 230 / 0.16);

    position: relative;
    isolation: isolate;
    margin-inline: -0.625rem;
    padding: 0.625rem 0.625rem 0;
    border-radius: 6px 6px 4px 4px;
    background-color: var(--r26-rack-wood);
    box-shadow:
      inset 0 1px 0 var(--r26-rack-edge),
      0 2px 2px rgb(20 12 6 / 0.3),
      0 22px 40px -14px rgb(20 12 6 / 0.55);
  }

  .r26-rack-sheet {
    /* この余白は前板の裏に隠れる */
    padding-bottom: 0.75rem;
    /* ラックの中では、前の段の板の影が紙の上端に落ちる */
    box-shadow: inset 0 7px 6px -6px rgb(20 12 6 / 0.35);
    transition: translate 0.2s ease;
  }

  .r26-rack-pulled {
    visibility: hidden;
  }

  .r26-rack-lip {
    position: relative;
    height: 1rem;
    margin-top: -0.75rem;
    margin-inline: -0.625rem;
    background-color: var(--r26-rack-wood);
    box-shadow: inset 0 1px 0 var(--r26-rack-edge);
  }

  /* いちばん手前の板はラックの前面。少し厚い */
  li:last-child .r26-rack-lip {
    height: 1.75rem;
    border-radius: 0 0 4px 4px;
  }

  /* 指をかけると、紙が段から少し引き出される */
  li:hover .r26-rack-sheet,
  li:focus-within .r26-rack-sheet {
    translate: 0 -0.5rem;
  }

  @media (prefers-reduced-motion: reduce) {
    .r26-rack-sheet {
      transition: none;
    }
  }
</style>
