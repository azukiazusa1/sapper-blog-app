<script lang="ts">
  import { onMount } from "svelte";
  import { m } from "$paraglide/messages";

  // 誌面に刷った文字のような共有ボタン。墨の枠と明朝で、紙の上でも浮かない
  interface Props {
    url: string;
    text: string;
    /** 表紙の画像 */
    image: string;
    imageName: string;
  }

  let { url, text, image, imageName }: Props = $props();

  let canShare = $state(false);
  let copied = $state(false);

  onMount(() => {
    canShare = "share" in navigator;
  });

  const share = () => {
    navigator
      // 共有先によって url を無視するので、本文にも url を入れる
      .share({ title: text, text: `${text}\n${url}` })
      .catch(() => {
        // 閉じられたときは何もしない
      });
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  };

  const xUrl = $derived(
    `https://x.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
  );
</script>

<ul class="flex flex-wrap items-center justify-center gap-3">
  {#if canShare}
    <li>
      <button
        type="button"
        class="r26-ink-button r26-ink-solid"
        onclick={share}
      >
        {m.recap2026ShareNative()}
      </button>
    </li>
  {/if}
  <li>
    <a
      class="r26-ink-button"
      href={xUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {m.recap2026ShareX()}
    </a>
  </li>
  <li>
    <button type="button" class="r26-ink-button" onclick={copy}>
      {copied ? m.recap2026LinkCopied() : m.recap2026CopyLink()}
    </button>
  </li>
  <li>
    <a class="r26-ink-button" href={image} download={imageName}>
      {m.recap2026DownloadCover()}
    </a>
  </li>
</ul>
<p class="sr-only" aria-live="polite">
  {copied ? m.recap2026LinkCopied() : ""}
</p>
