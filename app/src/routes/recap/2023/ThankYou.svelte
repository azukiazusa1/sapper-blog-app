<script>
  import Section from "../Section.svelte";
  import { localizeHref } from "#lib/localizeHref.js";
</script>

<Section>
  <div>
    <h2 class="mb-16 text-center text-2xl font-bold md:text-8xl">
      Thank you for reading!
    </h2>

    <p class="text-xl">
      I hope you enjoyed this recap. I'm looking forward to seeing you again in
      2024👋
    </p>

    <div class="mt-16 text-center">
      <a
        href={localizeHref("/")}
        class="mr-3 inline-flex items-center justify-center rounded-lg bg-indigo-700 px-5 py-3 text-center text-base font-medium text-white hover:bg-indigo-800 focus:ring-4 focus:ring-indigo-300 dark:focus:ring-indigo-900"
      >
        Top
      </a>
    </div>
  </div>
</Section>

<style>
  h2 {
    word-break: auto-phrase;
  }
</style>
