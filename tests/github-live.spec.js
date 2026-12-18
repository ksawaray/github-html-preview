const { test, expect, chromium } = require("@playwright/test");
const path = require("path");

const EXTENSION_PATH = path.resolve(__dirname, "..");

const TEST_CASES = [
  {
    name: "mdn/learning-area (plain HTML file)",
    url: "https://github.com/mdn/learning-area/blob/main/html/introduction-to-html/getting-started/index.html",
    expectWarning: false,
  },
  {
    name: "kepler-doc (Jinja2 template)",
    url: "https://github.com/sustainable-computing-io/kepler-doc/blob/5646b25a245d49be6e2154a56f12d9e64694ba02/overrides/partials/footer.html",
    expectWarning: true,
  },
];

let context;

test.beforeAll(async () => {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  context = await chromium.launchPersistentContext("", {
    headless: false,
    executablePath,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      "--no-sandbox",
    ],
  });
});

test.afterAll(async () => {
  await context.close();
});

for (const tc of TEST_CASES) {
  test(`button is visible: ${tc.name}`, async () => {
    const page = await context.newPage();
    await page.goto(tc.url, { waitUntil: "domcontentloaded" });
    const btn = page.locator("#ghhtml-preview-btn");
    await expect(btn).toBeVisible({ timeout: 10000 });
  });

  test(`preview renders: ${tc.name}`, async () => {
    const page = await context.newPage();
    await page.goto(tc.url, { waitUntil: "domcontentloaded" });

    const btn = page.locator("#ghhtml-preview-btn");
    await expect(btn).toBeVisible({ timeout: 10000 });

    const [newPage] = await Promise.all([
      context.waitForEvent("page"),
      btn.click(),
    ]);

    await newPage.waitForURL(/^blob:/, { timeout: 10000 });
    await newPage.waitForLoadState("load");

    const bodyText = await newPage.locator("body").textContent();
    expect(bodyText?.trim().length).toBeGreaterThan(0);

    const warningVisible = await newPage.locator("text=template syntax").isVisible();
    if (tc.expectWarning) {
      expect(warningVisible).toBe(true);
    } else {
      expect(warningVisible).toBe(false);
    }
  });
}
