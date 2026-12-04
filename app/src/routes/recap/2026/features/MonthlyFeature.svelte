<script lang="ts">
  import { m } from "$paraglide/messages";
  import { getLocale } from "$paraglide/runtime";
  import { recap2026 } from "../Data2026";

  const locale = getLocale();
  const monthly = recap2026.monthly;
  const max = Math.max(...monthly);
  const peak = monthly.indexOf(max);
  const monthName = (index: number, style: "short" | "long") =>
    new Date(2026, index, 1).toLocaleDateString(locale, { month: style });
  const cutoff = new Date(
    `${recap2026.cutoff}T00:00:00+09:00`,
  ).toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tokyo",
  });
</script>

<!-- 本数の表は支援技術向け。見た目は下の棒グラフ -->
<table class="sr-only">
  <caption>{m.recap2026MonthlyCaption()}</caption>
  <thead>
    <tr>
      <th scope="col">{m.recap2026MonthlyMonthHeader()}</th>
      <th scope="col">{m.recap2026MonthlyPostsHeader()}</th>
    </tr>
  </thead>
  <tbody>
    {#each monthly as count, i (i)}
      <tr>
        <th scope="row">{monthName(i, "long")}</th>
        <td>{count}</td>
      </tr>
    {/each}
  </tbody>
</table>

<div aria-hidden="true" class="relative mt-auto">
  <!-- 赤ペンの注釈。最多の月の棒を指す -->
  <div
    class="absolute -top-2 flex flex-col items-center"
    style:left="calc({((peak + 0.5) / 12) * 100}% - 6rem)"
    style:width="12rem"
  >
    <p class="r26-pen text-center text-2xl leading-tight">
      {m.recap2026MonthlyNote()}
    </p>
    <svg
      class="r26-vermilion mt-1 h-10 w-8"
      viewBox="0 0 32 40"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
    >
      <path d="M14 2c4 10 6 22 3 34M9 28c3 3 6 6 8 9 3-4 6-7 10-9" />
    </svg>
  </div>

  <div class="flex h-80 items-end gap-1.5 pt-24 sm:gap-2.5">
    {#each monthly as count, i (i)}
      <div class="flex h-full flex-1 flex-col items-center justify-end">
        <span
          class="r26-serif mb-1 text-sm font-bold"
          class:r26-vermilion-text={i === peak}
        >
          {count}
        </span>
        <div
          class="w-full"
          class:opacity-60={i === 11}
          style:background={i === peak
            ? "var(--r26-vermilion)"
            : "var(--r26-ink)"}
          style:height="{(count / max) * 100}%"
        ></div>
      </div>
    {/each}
  </div>
  <div class="r26-rule flex gap-1.5 border-t pt-1 sm:gap-2.5">
    {#each monthly.keys() as i (i)}
      <span
        class="r26-serif r26-muted flex-1 text-center text-[0.65rem] sm:text-xs"
      >
        {monthName(i, "short")}
      </span>
    {/each}
  </div>
</div>

<p class="r26-mincho mt-6 text-xl font-bold">
  {m.recap2026MonthlyPeak({ month: monthName(peak, "long"), count: max })}
</p>
<p class="r26-muted mt-2 text-xs">
  {m.recap2026MonthlyDecember({ date: cutoff })}
</p>
