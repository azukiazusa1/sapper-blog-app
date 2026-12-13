<script lang="ts">
  import { self } from "svelte/legacy";

  import { isMatchPath } from "#lib/utils.js";
  import {
    deLocalizeHref,
    getLocale,
    locales,
    localStorageKey,
  } from "$paraglide/runtime";
  import { localizeHref } from "#lib/localizeHref.js";
  import { createEventDispatcher } from "svelte";
  import Title from "./Title.svelte";
  import ToggleDarkMode from "./ToggleDarkMode.svelte";
  import GitHub from "../Icons/GitHub.svelte";
  import RssIcon from "../Icons/Rss.svelte";
  import Robot from "../Icons/Robot.svelte";

  const dispatch = createEventDispatcher<{
    close: void;
    clickMoon: void;
  }>();

  const close = () => {
    dispatch("close");
  };

  function handleWindowKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      close();
    }
  }

  interface Props {
    isOpen?: boolean;
    segment: string;
    routes: string[];
    /** NEW バッジを付けるルート */
    newRoute?: string | null;
  }

  let { isOpen = false, segment, routes, newRoute = null }: Props = $props();
  let baseHref = $derived(deLocalizeHref(segment));
  let currentLocale = $derived(getLocale());
</script>

<svelte:window onkeydown={handleWindowKeyDown} />
{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    onclick={self(close)}
    class="fixed inset-0 z-10 overflow-y-auto bg-stone-900 opacity-50"
  ></div>
{/if}
<aside
  class={`fixed top-0 left-0 z-60 flex h-full w-72 transform flex-col justify-between overflow-auto bg-stone-50 transition-all duration-300 ease-in-out border-r border-stone-200 dark:border-stone-800 dark:bg-stone-950 ${
    isOpen ? "visible translate-x-0 " : "invisible -translate-x-full"
  }`}
>
  <div>
    <div class="flex w-full items-center justify-between p-4">
      <Title />
      <ToggleDarkMode right={true} />
    </div>
    <div class="mt-6 px-3">
      <ul class="space-y-2">
        {#each routes as route}
          <li>
            <a
              onclick={close}
              aria-current={isMatchPath(route, segment) ? "page" : undefined}
              href={localizeHref(route)}
              class={`flex items-center rounded px-4 py-3 capitalize font-medium transition-colors hover:bg-stone-100 dark:hover:bg-stone-800 ${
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
    </div>
    <div class="mt-4 px-3">
      <div class="flex gap-2">
        {#each locales as locale}
          <a
            href={localizeHref(baseHref, { locale })}
            data-sveltekit-reload
            onclick={() => {
              localStorage.setItem(localStorageKey, locale);
              close();
            }}
            class={`flex-1 rounded px-4 py-2 text-center text-sm font-mono font-medium uppercase transition-colors ${
              currentLocale === locale
                ? "bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900"
                : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
            }`}>{locale}</a
          >
        {/each}
      </div>
    </div>
  </div>
  <div class="flex w-full items-center justify-center gap-2 p-6">
    <a
      href={localizeHref("/rss.xml")}
      target="_blank"
      class="flex h-10 w-10 items-center justify-center rounded bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
      rel="noopener noreferrer"
      aria-label="RSS"
    >
      <RssIcon className="h-5 w-5" />
    </a>
    <a
      href={localizeHref("/llms.txt")}
      target="_blank"
      class="flex h-10 w-10 items-center justify-center rounded bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
      rel="noopener noreferrer"
      aria-label="LLMS"
    >
      <Robot className="h-5 w-5" />
    </a>
    <a
      href="https://github.com/azukiazusa1/sapper-blog-app"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="GitHub"
      class="flex h-10 w-10 items-center justify-center rounded bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
    >
      <GitHub className="h-5 w-5" />
    </a>
  </div>
</aside>
