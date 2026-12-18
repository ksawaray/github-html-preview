const { test, chromium } = require("@playwright/test");
const path = require("path");

const EXTENSION_PATH = path.resolve(__dirname, "..");
const URL = "https://github.com/mdn/learning-area/blob/main/html/introduction-to-html/getting-started/index.html";

// Utility test for capturing button layout and alignment.
// Run manually to verify visual appearance after CSS changes.
test("capture toolbar screenshot and inspect layout", async () => {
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
  await page.waitForSelector("#ghhtml-preview-btn", { timeout: 10000 });
  await page.waitForTimeout(1000);

  const info = await page.evaluate(() => {
    const btn = document.getElementById("ghhtml-preview-btn");
    const parent = btn.parentElement;
    const rawBtn = document.querySelector('a[data-testid="raw-button"], a[href*="/raw/"]');

    const getInfo = el => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        tag: el.tagName,
        height: r.height,
        top: r.top,
        display: s.display,
        alignItems: s.alignItems,
        gap: s.gap,
      };
    };

    return {
      btn: getInfo(btn),
      parent: getInfo(parent),
      rawBtn: getInfo(rawBtn),
    };
  });

  console.log("btn:", info.btn);
  console.log("parent:", info.parent);
  console.log("rawBtn:", info.rawBtn);

  const parent = page.locator("#ghhtml-preview-btn").locator("..");
  await parent.screenshot({ path: "tests/toolbar-wide.png" });

  await context.close();
});
