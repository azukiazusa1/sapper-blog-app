// 2026 Recap の人気記事を「公開から 30 日間の閲覧数」で集計し、
// app/src/routes/recap/2026/popular.json に上位 3 本を書く。
// 使い方: npm run recap:popular -w packages/content-management -- <締め日 YYYY-MM-DD>
// 締め日の前日までの GA のデータを使い、締め日の 30 日前までに公開した記事だけを比べる。
// 書いた後に scripts/recap-2026-data.mjs を同じ締め日で実行し直す。
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yamlFront from "yaml-front-matter";
import { getPageViewsByDate } from "../api.ts";

const WINDOW_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

const cutoff = process.argv[2];
if (!cutoff || !/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) {
  console.error("締め日を YYYY-MM-DD で指定してください");
  process.exit(1);
}

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);
const postsDir = path.join(root, "contents/blogPost");
const outFile = path.join(root, "app/src/routes/recap/2026/popular.json");

const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;
const fromDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

const lastDataDay = toDay(cutoff) - 1;
const latestEligible = fromDay(lastDataDay - WINDOW_DAYS + 1);

const posts = new Map<string, { title: string; publishedDay: number }>();
for (const file of await fs.readdir(postsDir)) {
  if (!file.endsWith(".md")) continue;
  const front = yamlFront.loadFront(
    await fs.readFile(path.join(postsDir, file), "utf8"),
  );
  const data = {
    createdAt: front["createdAt"] as unknown,
    published: front["published"] as unknown,
    slug: front["slug"] as unknown,
    title: front["title"] as unknown,
  };
  const createdAt =
    data.createdAt instanceof Date
      ? data.createdAt.toISOString()
      : String(data.createdAt ?? "");
  const published = createdAt.slice(0, 10);
  if (
    data.published === true &&
    published.startsWith("2026-") &&
    published <= latestEligible
  ) {
    posts.set(String(data.slug), {
      title: String(data.title),
      publishedDay: toDay(published),
    });
  }
}

const rows = await getPageViewsByDate({
  startDate: "2026-01-01",
  endDate: fromDay(lastDataDay),
});

const views = new Map<string, number>();
for (const row of rows) {
  const slug = row.path.replace(/^\/blog\/|\/$/g, "");
  const post = posts.get(slug);
  if (!post) continue;
  const offset = toDay(row.date) - post.publishedDay;
  if (offset < 0 || offset >= WINDOW_DAYS) continue;
  views.set(slug, (views.get(slug) ?? 0) + row.views);
}

const ranking = [...views.entries()].sort((a, b) => b[1] - a[1]);

console.log(
  `公開から ${WINDOW_DAYS} 日間の閲覧数（${latestEligible} までに公開した記事、GA は ${fromDay(lastDataDay)} まで）`,
);
ranking.slice(0, 10).forEach(([slug, count], i) => {
  console.log(`${i + 1}. ${posts.get(slug)!.title} (${count})`);
});

await fs.writeFile(
  outFile,
  `${JSON.stringify(
    ranking.slice(0, 3).map(([slug, count]) => ({ slug, views: count })),
    null,
    2,
  )}\n`,
);
console.log(`${path.relative(root, outFile)} を更新しました`);
