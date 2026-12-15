import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { createHtmlReport } from "axe-html-reporter";

/**
 * フェードインなどのアニメーションの途中でチェックすると、
 * 半透明の文字を低コントラストと判定してしまうため、
 * 終わりのあるアニメーションが終わるまで待つ。
 */
const waitForAnimations = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
};

const testPaths = [
  {
    path: "/",
    disableRules: [],
  },
  {
    path: "/blog",
    disableRules: [],
  },
  {
    path: "/blog/markdown-test",
    disableRules: ["label", "link-in-text-block"],
  },
  {
    path: "/blog/shorts/1UDPiygMqSrFihISpf4Mln",
    disableRules: [],
  },
  {
    path: "/about",
    disableRules: [],
  },
  {
    path: "/tags",
    disableRules: [],
  },
  {
    path: "/tags/graphql",
    disableRules: [],
  },
];

for (const { path, disableRules } of testPaths) {
  test(`a11y: ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`http://localhost:3000${path}`);
    await waitForAnimations(page);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .disableRules(disableRules)
      .analyze();

    if (results.violations.length > 0) {
      createHtmlReport({
        results,
        options: {
          reportFileName: `${path.replace(/\//g, "-")}.html`,
        },
      });
    }

    expect(results.violations).toHaveLength(0);
  });

  test(`a11y: ${path} (dark)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.goto(`http://localhost:3000${path}`);
    await waitForAnimations(page);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .disableRules(disableRules)
      .analyze();

    if (results.violations.length > 0) {
      createHtmlReport({
        results,
        options: {
          reportFileName: `${path.replace(/\//g, "-")}-dark.html`,
        },
      });
    }

    expect(results.violations).toHaveLength(0);
  });
}
