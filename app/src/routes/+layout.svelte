<script lang="ts">
  import { run } from "svelte/legacy";

  import "../app.css";
  import "nprogress/nprogress.css";
  import NProgress from "nprogress";
  import { navigating } from "$app/state";
  import Header from "../components/Header/Header.svelte";
  import Footer from "../components/Footer/Footer.svelte";
  import RecapNotificationBanner from "../components/RecapNotificationBanner/RecapNotificationBanner.svelte";
  import { page } from "$app/state";
  import GoogleAnalytics from "../components/GoogleAnalytics.svelte";
  import { removeTrailingSlash } from "#lib/utils.js";
  import { onNavigate } from "$app/navigation";
  import { deLocalizeUrl } from "$paraglide/runtime";

  // Recap はヘッダーとフッターを出さず、ページ全体を使う
  const isFullBleedRecap = (href: string) =>
    ["/recap/2024", "/recap/2025", "/recap/2026", "/recap/2026/cover"].includes(
      removeTrailingSlash(deLocalizeUrl(href).pathname),
    );

  interface Props {
    children?: import("svelte").Snippet;
  }

  let { children }: Props = $props();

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
      document.documentElement.dataset.theme = "system";
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      localStorage.setItem("theme", "system");
    } else if (localStorage.theme === "dark") {
      document.documentElement.dataset.theme = "dark";
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.dataset.theme = "light";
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
  {#if !isFullBleedRecap(page.url.href)}
    <RecapNotificationBanner />
    <Header segment={page.url.pathname} />
  {/if}

  <main>
    {@render children?.()}
  </main>

  {#if !isFullBleedRecap(page.url.href)}
    <Footer />
  {/if}
</div>
