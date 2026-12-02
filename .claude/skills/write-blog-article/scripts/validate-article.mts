#!/usr/bin/env -S npx tsx

import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { loadBlogPost } from "../../../../packages/content-management/src/fileOperation.ts";

const main = async () => {
  const articlePath = process.argv[2];

  if (!articlePath) {
    console.error("Usage: validate-article.mts <contents/blogPost/article.md>");
    process.exit(2);
  }

  const embedsDir = fileURLToPath(
    new URL("../../../../contents/embeds/", import.meta.url),
  );
  const missingEmbeds = [
    ...readFileSync(articlePath, "utf8").matchAll(/^html>\s*([\w-]+)\s*$/gm),
  ]
    .map(([, name]) => name)
    .filter((name) => !existsSync(`${embedsDir}${name}.html`));
  if (missingEmbeds.length > 0) {
    console.error(
      missingEmbeds
        .map(
          (name) => `html> ${name}: contents/embeds/${name}.html がありません`,
        )
        .join("\n"),
    );
    process.exit(1);
  }

  const filename = basename(articlePath, ".md");
  const locale = articlePath.includes("/blogPost/en/") ? "en-GB" : "en-US";
  const result = await loadBlogPost(filename, locale);

  if (!result.success) {
    const error =
      result.error instanceof Error
        ? (result.error.stack ?? result.error.message)
        : JSON.stringify(result.error, null, 2);
    console.error(error);
    process.exit(1);
  }

  console.log(`Valid: ${articlePath}`);
};

void main();
