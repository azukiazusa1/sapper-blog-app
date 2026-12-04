<script lang="ts">
  import { m } from "$paraglide/messages";
  import { getLocale } from "$paraglide/runtime";
  import { recap2026 } from "../Data2026";

  const locale = getLocale();
  const format = (value: number) => value.toLocaleString(locale);
  const cutoff = new Date(
    `${recap2026.cutoff}T00:00:00+09:00`,
  ).toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tokyo",
  });
</script>

<!-- 紙の右端で裁ち落とす巨大な数字。読める数字は下に別に置く -->
<div
  aria-hidden="true"
  class="r26-serif r26-vermilion pointer-events-none absolute -top-24 -right-[22%] text-[15rem] leading-none font-black opacity-90 select-none sm:-top-32 sm:-right-[18%] sm:text-[22rem]"
>
  {recap2026.totalPosts}
</div>

<div class="relative mt-auto grid grid-cols-12 gap-y-6 pt-40 sm:pt-56">
  <p
    class="r26-mincho col-span-12 text-4xl font-extrabold sm:col-span-9 sm:col-start-1 sm:-ml-4 sm:text-5xl"
  >
    {m.recap2026CountPosts({ count: format(recap2026.totalPosts) })}
  </p>
  <div class="r26-rule col-span-12 border-t sm:col-span-8 sm:col-start-5"></div>
  <p
    class="r26-mincho col-span-12 text-xl sm:col-span-8 sm:col-start-5 sm:text-2xl"
  >
    {m.recap2026CountChars({ chars: format(recap2026.totalChars) })}
  </p>
  <p class="r26-muted col-span-12 text-sm sm:col-span-8 sm:col-start-5">
    {m.recap2026CountCutoff({ date: cutoff })}
  </p>
</div>
