<script lang="ts">
  import { m } from "$paraglide/messages";
  import { getLocale } from "$paraglide/runtime";
  import { recap2026 } from "../Data2026";

  const locale = getLocale();
  const format = (value: number) => value.toLocaleString(locale);
</script>

<!-- 紙の右端で裁ち落とす巨大な数字。読み上げ用の本数は下に別に置く -->
<div
  aria-hidden="true"
  class="r26-serif r26-vermilion pointer-events-none relative -mr-[18%] self-end text-[clamp(10rem,44vw,21rem)] leading-none font-black whitespace-nowrap opacity-90 select-none sm:-mr-[16%] sm:text-[25rem]"
>
  {recap2026.totalPosts}
</div>

<div class="relative mt-6 grid grid-cols-12 gap-y-6">
  <!-- 見た目は上の巨大な数字で伝わるので、本数の文は読み上げ用にだけ置く -->
  <p class="sr-only">
    {m.recap2026CountPosts({ count: format(recap2026.totalPosts) })}
  </p>
  <div class="r26-rule col-span-12 border-t sm:col-span-8 sm:col-start-5"></div>
  <p
    class="r26-mincho col-span-12 text-xl sm:col-span-8 sm:col-start-5 sm:text-2xl"
  >
    {m.recap2026CountChars({ chars: format(recap2026.totalChars) })}
  </p>
</div>
