// 2026 Recap の集計データとクイズデータを contents/blogPost から生成する。
// 使い方: node scripts/recap-2026-data.mjs [締め日 YYYY-MM-DD] [--popular <file>]
// 公開直前に締め日を指定して実行し直す。
// 人気記事は popular.json（[{ "slug": "...", "views": 123 }]）を recap:popular コマンドで書いておくと、
// タイトル・概要・サムネイルを記事から引いて stats.json に入れる。登壇は Data2026.ts に手で書く。
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const root = path.resolve(import.meta.dirname, "..");
const postsDir = path.join(root, "contents/blogPost");
const recapDir = path.join(root, "app/src/routes/recap/2026");
const args = process.argv.slice(2);
const popularIndex = args.indexOf("--popular");
const popularFile =
  popularIndex >= 0
    ? path.resolve(args[popularIndex + 1])
    : path.join(recapDir, "popular.json");
const cutoff =
  args.find((arg) => /^\d{4}-\d{2}-\d{2}$/.test(arg)) ??
  new Date().toISOString().slice(0, 10);

const readPost = (file) => {
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  return { data, content };
};

const posts = fs
  .readdirSync(postsDir)
  .filter((f) => f.endsWith(".md"))
  .map((f) => ({ file: f, ...readPost(path.join(postsDir, f)) }))
  .filter(({ data }) => {
    const createdAt = String(data.createdAt ?? "");
    return (
      data.published === true &&
      createdAt.startsWith("2026-") &&
      createdAt.slice(0, 10) <= cutoff
    );
  })
  .sort((a, b) => String(a.data.createdAt).localeCompare(b.data.createdAt));

const tagCounts = new Map();
for (const { data } of posts) {
  for (const tag of data.tags ?? []) {
    tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
}

const monthly = Array.from({ length: 12 }, () => 0);
for (const { data } of posts) {
  monthly[Number(String(data.createdAt).slice(5, 7)) - 1] += 1;
}

const quizPosts = posts.filter(
  ({ data }) => (data.selfAssessment?.quizzes ?? []).length > 0,
);

const stats = {
  cutoff,
  totalPosts: posts.length,
  // recap コマンドと同じく、本文から空白を除いた文字数
  totalChars: posts.reduce(
    (sum, { content }) => sum + content.replace(/\s/g, "").length,
    0,
  ),
  topTags: [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([name, count]) => ({ name, count })),
  monthly,
  quizPosts: quizPosts.length,
  // 出題できる問題の数。英語版はクイズのある訳だけを数えるので、言語ごとに持つ
  quizQuestions: { ja: 0, en: 0 },
  translatedPosts: posts.filter(({ file }) =>
    fs.existsSync(path.join(postsDir, "en", file)),
  ).length,
  popularPosts: JSON.parse(fs.readFileSync(popularFile, "utf8")).map(
    ({ slug, views }) => {
      const post = posts.find(({ data }) => data.slug === slug);
      if (!post)
        throw new Error(`popular: 2026 年の記事に ${slug} がありません`);
      const enFile = path.join(postsDir, "en", post.file);
      const en = fs.existsSync(enFile) ? readPost(enFile).data : null;
      return {
        slug,
        views: typeof views === "number" ? views : null,
        title: { ja: post.data.title, en: en?.title ?? post.data.title },
        about: { ja: post.data.about, en: en?.about ?? post.data.about },
        thumbnail: post.data.thumbnail ?? null,
      };
    },
  ),
};

const toQuizItems = (entries) =>
  entries.flatMap(({ slug, title, quizzes }) =>
    quizzes.map((quiz) => ({
      slug,
      title,
      question: quiz.question,
      answers: quiz.answers.map((answer) => ({
        text: answer.text,
        correct: answer.correct === true,
        explanation: answer.explanation,
      })),
    })),
  );

const quizJa = toQuizItems(
  quizPosts.map(({ data }) => ({
    slug: data.slug,
    title: data.title,
    quizzes: data.selfAssessment.quizzes,
  })),
);

const quizEn = toQuizItems(
  quizPosts.flatMap(({ file }) => {
    const enFile = path.join(postsDir, "en", file);
    if (!fs.existsSync(enFile)) return [];
    const { data } = readPost(enFile);
    const quizzes = data.selfAssessment?.quizzes ?? [];
    if (data.published !== true || quizzes.length === 0) return [];
    return [{ slug: data.slug, title: data.title, quizzes }];
  }),
);

stats.quizQuestions = { ja: quizJa.length, en: quizEn.length };

const statsFile = path.join(recapDir, "stats.json");
const staticDir = path.join(root, "app/static/recap/2026");
fs.mkdirSync(path.dirname(statsFile), { recursive: true });
fs.mkdirSync(staticDir, { recursive: true });
fs.writeFileSync(statsFile, `${JSON.stringify(stats, null, 2)}\n`);
fs.writeFileSync(path.join(staticDir, "quiz-ja.json"), JSON.stringify(quizJa));
fs.writeFileSync(path.join(staticDir, "quiz-en.json"), JSON.stringify(quizEn));

console.log(
  `cutoff=${cutoff} posts=${stats.totalPosts} chars=${stats.totalChars} quiz(ja/en)=${quizJa.length}/${quizEn.length}`,
);
