<script lang="ts">
  interface Props {
    data: Record<string, unknown>;
  }

  let { data }: Props = $props();

  // 記事タイトルなどに閉じタグの文字列が含まれても script 要素が途中で終わらないよう < をエスケープする
  let json = $derived(JSON.stringify(data).replace(/</g, "\\u003c"));
  // 閉じタグをそのまま書くとこのコンポーネント自身の script ブロックが閉じてしまうため分割している
  let html = $derived(
    `<script type="application/ld+json">${json}</` + `script>`,
  );
</script>

<svelte:head>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html html}
</svelte:head>
