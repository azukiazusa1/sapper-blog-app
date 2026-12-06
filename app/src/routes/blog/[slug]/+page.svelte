<script lang="ts">
  import Card from "../../../components/Card/Card.svelte";
  import Ogp from "../../../components/Ogp.svelte";
  import JsonLd from "../../../components/JsonLd.svelte";
  import PostList from "../../../components/PostList.svelte";
  import TwitterShareButton from "../../../components/TwitterShareButton.svelte";
  import HatenaShareButton from "../../../components/HatenaShareButton.svelte";
  import GitHubEditButton from "../../../components/GitHubEditButton.svelte";
  import PreferredSourceButton from "../../../components/PreferredSourceButton.svelte";
  import type { PageData } from "./$types";
  import variables from "#lib/variables.js";
  import ShareButton from "../../../components/ShareButton.svelte";
  import Contributors from "../../../components/Contributors/Contributors.svelte";
  import Prev from "../../../components/Icons/Prev.svelte";
  import SelfAssessment from "../../../components/SelfAssessment/SelfAssessment.svelte";
  import { getLocale } from "$paraglide/runtime";
  import { localizeHref } from "#lib/localizeHref.js";
  import { m } from "$paraglide/messages";

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  let post = $derived(data.post);
  let contents = $derived(data.contents);
  let toc = $derived(data.toc);
  let rawMarkdown = $derived(data.rawMarkdown);
  let contributors = $derived(data.contributors);

  let url = $derived(
    `${variables.baseURL}${localizeHref(`/blog/${post.slug}`)}`,
  );
  let isEnglish = $derived(getLocale() === "en");
  let originalJapaneseUrl = $derived(
    localizeHref(`/blog/${post.slug}`, { locale: "ja" }),
  );
  let japaneseUrl = $derived(`${variables.baseURL}${originalJapaneseUrl}`);
  let englishUrl = $derived(
    `${variables.baseURL}${localizeHref(`/blog/${post.slug}`, { locale: "en" })}`,
  );
  let hasEnglish = $derived(Boolean(post.englishTitle));
  // 英訳がない記事の /en/ ページは日本語本文のフォールバックなので、日本語版を正規 URL とする
  let isEnglishContent = $derived(isEnglish && hasEnglish);
  let contentLocale: "ja" | "en" = $derived(isEnglishContent ? "en" : "ja");
  let canonicalUrl = $derived(isEnglish && !hasEnglish ? japaneseUrl : url);
  let ogpImage = $derived(
    isEnglishContent
      ? `${variables.ogpBaseURL}/blog/ogp/en/${post.slug}.png`
      : `${variables.ogpBaseURL}/blog/ogp/${post.slug}.png`,
  );

  let blogPosting = $derived({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.about,
    image: [ogpImage],
    datePublished: post.createdAt,
    dateModified: post.updatedAt ?? post.createdAt,
    inLanguage: contentLocale,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    keywords: post.tagsCollection?.items.map((tag) => tag?.name),
    author: {
      "@type": "Person",
      name: "azukiazusa",
      url: `${variables.baseURL}/about`,
      sameAs: ["https://x.com/azukiazusa9", "https://github.com/azukiazusa1"],
    },
  });
  let breadcrumbList = $derived({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        name: m.ogSiteName({}, { locale: contentLocale }),
        item: `${variables.baseURL}${localizeHref("/", { locale: contentLocale })}`,
      },
      {
        name: "Blog",
        item: `${variables.baseURL}${localizeHref("/blog", { locale: contentLocale })}`,
      },
      { name: post.title, item: canonicalUrl },
    ].map((element, index) => ({
      "@type": "ListItem",
      position: index + 1,
      ...element,
    })),
  });
</script>

<svelte:head>
  <title>{post.title}</title>
  <meta name="description" content={post.about} />
  <link rel="canonical" href={canonicalUrl} />
  {#if hasEnglish}
    <link rel="alternate" hreflang="ja" href={japaneseUrl} />
    <link rel="alternate" hreflang="en" href={englishUrl} />
    <link rel="alternate" hreflang="x-default" href={japaneseUrl} />
  {/if}
  <meta name="robots" content="max-image-preview:large" />
</svelte:head>

<Ogp
  title={post.title}
  description={post.about}
  url={canonicalUrl}
  locale={isEnglishContent ? "en_US" : "ja_JP"}
  image={ogpImage}
/>

<JsonLd data={blogPosting} />
<JsonLd data={breadcrumbList} />

<div class="mx-auto my-6 px-4 max-w-6xl">
  <a
    href={localizeHref("/blog")}
    class="inline-flex items-center gap-1 px-4 py-2 text-sm font-medium text-stone-800 transition-colors dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700"
  >
    <Prev className="h-4 w-4" />
    Back to blog
  </a>
</div>

<div>
  {#if isEnglish}
    <div class="mx-auto mb-4 max-w-5xl px-4">
      <div
        class="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
        role="note"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="mt-0.5 h-4 w-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
          />
        </svg>
        <span>
          This article was translated from Japanese by AI and may contain
          inaccuracies. For the most accurate content, please refer to the
          <a
            href={originalJapaneseUrl}
            class="font-medium underline underline-offset-2 hover:opacity-75"
            data-sveltekit-reload>original Japanese version</a
          >.
        </span>
      </div>
    </div>
  {/if}

  {#key post.slug}
    <Card
      slug={post.slug}
      title={post.title}
      about={post.about}
      tags={post.tagsCollection.items}
      createdAt={post.createdAt}
      audio={post.audio}
      thumbnail={{
        title: post.thumbnail?.title ?? "",
        url: post.thumbnail?.url ?? "",
      }}
      {contents}
      {toc}
      {rawMarkdown}
    />
  {/key}

  <div class="mx-auto max-w-5xl px-4 py-6">
    {#if post.selfAssessment?.quizzes.length > 0}
      <div class="py-6">
        <SelfAssessment quizzes={post.selfAssessment.quizzes} />
      </div>
    {/if}
  </div>

  <div class="mx-auto max-w-5xl px-4">
    <div class="my-8 border-t border-stone-200 dark:border-stone-800"></div>
    <div class="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-stretch">
      <div class="flex flex-col p-6">
        <Contributors {contributors} />
      </div>
      <div class="flex flex-col p-6">
        <div class="flex flex-col gap-4">
          <GitHubEditButton slug={post.slug} />
          <div class="flex flex-wrap items-center gap-3">
            <ShareButton {url} text={post.title}>
              {#snippet fallback()}
                <div class="flex items-center">
                  <div class="mr-2 font-medium">{m.shareArticle()}</div>
                  <div class="flex gap-2">
                    <TwitterShareButton {url} text={post.title} />
                    <HatenaShareButton {url} text={post.title} />
                  </div>
                </div>
              {/snippet}
            </ShareButton>
            <PreferredSourceButton />
          </div>
          <div class="text-sm text-stone-500 dark:text-stone-400">
            <a
              href={localizeHref(`/blog/${post.slug}.md`)}
              class="inline-flex items-center gap-1 text-stone-700 hover:underline dark:text-stone-300"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
              {m.markdownVersion()}
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="mx-auto mt-16 max-w-6xl px-4 py-8">
  <h2
    class="mb-6 border-b border-stone-200 pb-3 font-mono text-base font-medium uppercase tracking-[0.2em] text-stone-500 dark:border-stone-700 dark:text-stone-400"
  >
    {m.relatedArticles()}
  </h2>
  <div>
    <PostList posts={post.relatedArticleCollection?.items} small />
  </div>
</div>
