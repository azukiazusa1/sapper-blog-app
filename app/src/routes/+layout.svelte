<script lang="ts">
  import { run } from "svelte/legacy";

  import "../app.css";
  import "nprogress/nprogress.css";
  import NProgress from "nprogress";
  import { navigating } from "$app/state";
  import Header from "../components/Header/Header.svelte";
  import Footer from "../components/Footer/Footer.svelte";
  import { page } from "$app/state";
  import GoogleAnalytics from "../components/GoogleAnalytics.svelte";
  import { removeTrailingSlash } from "#lib/utils.js";
  import { onNavigate } from "$app/navigation";
  import { deLocalizeUrl } from "$paraglide/runtime";

  interface Props {
    children?: import("svelte").Snippet;
  }

  let { children }: Props = $props();

  const hideSiteChrome = $derived(
    ["/recap/2024", "/recap/2025", "/recap/2026"].includes(
      removeTrailingSlash(deLocalizeUrl(new URL(page.url.href)).pathname),
    ),
  );

  onNavigate((navigation) => {
    if (navigation.shallow) return;
    if (!document.startViewTransition) return;

    return new Promise((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
    });
  });

  NProgress.configure({
    showSpinner: false,
  });

  run(() => {
    if (navigating.to) {
      NProgress.start();
    }
    if (!navigating.to) {
      NProgress.done();
    }
  });
</script>

<svelte:head>
  <script>
    if (!("theme" in localStorage) || localStorage.theme === "system") {
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        document.documentElement.classList.add("dark");
      }
      localStorage.setItem("theme", "system");
    } else if (localStorage.theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    const mediaQueryLlistener = (e) => {
      if (localStorage.theme === "system") {
        if (e.matches) {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
    };

    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", mediaQueryLlistener);
  </script>
</svelte:head>

<GoogleAnalytics />

<div
  class="grain min-h-screen bg-stone-50 text-stone-800 dark:bg-stone-950 dark:text-stone-100"
>
  {#if !hideSiteChrome}
    <Header segment={page.url.pathname} />
  {/if}

  <main>
    {@render children?.()}
  </main>

  {#if !hideSiteChrome}
    <Footer />
  {/if}
</div>
