const { test, chromium } = require("@playwright/test");
const path = require("path");

const EXTENSION_PATH = path.resolve(__dirname, "..");
const URL = "https://github.com/mdn/learning-area/blob/main/html/introduction-to-html/getting-started/index.html";

// Utility test for inspecting GitHub's code viewer DOM structure.
// Run this manually when GitHub updates their UI to find updated selectors.
test("inspect GitHub code viewer DOM structure", async () => {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const context = await chromium.launchPersistentContext("", {
    headless: false,
    executablePath,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      "--no-sandbox",
    ],
  });

  const page = await context.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3000);

  const result = await page.evaluate(() => {
    const checks = {
      ".blob-code-inner": document.querySelectorAll(".blob-code-inner").length,
      ".react-code-lines": document.querySelectorAll(".react-code-lines").length,
      ".react-code-line-contents": document.querySelectorAll(".react-code-line-contents").length,
      "[data-testid='code-view']": document.querySelectorAll("[data-testid='code-view']").length,
      "[data-testid='blob-code-view']": document.querySelectorAll("[data-testid='blob-code-view']").length,
    };

    // All data-testid values containing code/blob/file/view/line
    const testIds = [...new Set(
      Array.from(document.querySelectorAll("[data-testid]"))
        .map(el => el.dataset.testid)
        .filter(id => /code|blob|file|view|line/i.test(id))
    )];

    const candidates = [
      '[data-testid="code-view"]',
      '[data-testid="blob-code-view"]',
      '.react-code-lines',
      '.blob-code-inner',
    ].map(sel => {
      const el = document.querySelector(sel);
      return { sel, found: !!el, preview: el ? el.textContent.trim().substring(0, 80) : null };
    });

    return { checks, testIds, candidates };
  });

  console.log("\n--- selector hit counts ---");
  console.log(JSON.stringify(result.checks, null, 2));
  console.log("\n--- data-testid values (code-related) ---");
  console.log(result.testIds);
  console.log("\n--- candidate selector previews ---");
  result.candidates.forEach(c => console.log(c));

  await context.close();
});
