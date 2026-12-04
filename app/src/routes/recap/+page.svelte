<script lang="ts">
  import { localizeHref } from "$paraglide/runtime";
</script>

<svelte:head>
  <title>Recap</title>
  <link rel="canonical" href="https://azukiazusa.dev/recap" />
  <meta name="description" content="azukiazusa.dev の Recap の一覧。" />
</svelte:head>

<div
  class="flex min-h-[calc(100vh-3.5rem-6rem-2rem)] items-center justify-center"
>
  <ul class="space-y-4">
    <li>
      <a class="text-xl hover:underline" href={localizeHref("/recap/2026")}
        >2026</a
      >
    </li>
    <li>
      <a class="text-xl hover:underline" href={localizeHref("/recap/2025")}
        >2025</a
      >
    </li>
    <li>
      <a class="text-xl hover:underline" href={localizeHref("/recap/2024")}
        >2024</a
      >
    </li>
    <li>
      <a class="text-xl hover:underline" href={localizeHref("/recap/2023")}
        >2023</a
      >
    </li>
  </ul>
</div>
