<script lang="ts">
  // OGP 画像の撮影専用。scripts/recap-2026-ogp.mjs が 1200×630 で撮影する
  import "../recap2026.css";
  import Cover from "../Cover.svelte";
  import { missingRecapData } from "../Data2026";

  // 未入力のデータがあれば撮影スクリプトが止まれるよう、属性で渡す
  const missing = missingRecapData().join(",");
</script>

<svelte:head>
  <title>azukiazusa.dev 2026 Recap cover</title>
  <meta name="robots" content="noindex" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link
    rel="preconnect"
    href="https://fonts.gstatic.com"
    crossorigin="anonymous"
  />
  <link
    href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,900&family=Shippori+Mincho:wght@600;800&family=Zen+Kurenaido&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<div
  class="recap26"
  data-recap-cover
  data-missing={missing}
  style:width="1200px"
>
  <Cover showHeading={false} />
</div>
