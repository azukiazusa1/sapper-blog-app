<script lang="ts">
  import { isMatchPath } from "#lib/utils.js";
  import { localizeHref } from "#lib/localizeHref.js";

  interface Props {
    segment: string;
    routes: string[];
    /** NEW バッジを付けるルート */
    newRoute?: string | null;
  }

  let { segment, routes, newRoute = null }: Props = $props();
</script>

<nav class="px-1">
  <ul class="flex items-center space-x-1">
    {#each routes as route}
      <li>
        <a
          aria-current={isMatchPath(route, segment) ? "page" : undefined}
          href={localizeHref(route)}
          class={`rounded capitalize font-medium transition-colors hover:bg-stone-100 dark:hover:bg-stone-800 px-3 py-1.5 ${
            isMatchPath(route, segment)
              ? "bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-50"
              : ""
          }`}
        >
          {route.slice(1)}
          {#if route === newRoute}
            <span
              class="ml-1.5 inline-flex items-center rounded-sm bg-[#b4301a] px-1.5 py-0.5 text-[0.65rem] leading-none font-bold tracking-wider text-[#f4efe4] normal-case"
              >NEW</span
            >
          {/if}
        </a>
      </li>
    {/each}
  </ul>
</nav>
