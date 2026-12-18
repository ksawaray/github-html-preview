const { test, expect, chromium } = require("@playwright/test");
const path = require("path");
const fs = require("fs");
const { createServer, SAMPLE_HTML } = require("./mock-server");

const EXTENSION_PATH = path.resolve(__dirname, "..");
const PORT = 19876;

let server;
let context;
let contentScript;

test.beforeAll(async () => {
  contentScript = fs.readFileSync(
    path.join(EXTENSION_PATH, "content.js"),
    "utf8"
  );

  server = createServer();
  await new Promise((resolve) => server.listen(PORT, resolve));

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
  await new Promise((resolve) => server.close(resolve));
});

// Inject content.js into a mock page — necessary because the manifest only
// matches github.com, so the content script won't auto-inject on localhost.
async function openMockPage(context, filePath = "test.html") {
  const page = await context.newPage();
  await page.goto(
    `http://localhost:${PORT}/ksawaray/research/blob/main/${filePath}`
  );
  await page.evaluate(contentScript);
  return page;
}

test("Preview HTML button is visible", async () => {
  const page = await openMockPage(context);
  const btn = page.locator("#ghhtml-preview-btn");
  await expect(btn).toBeVisible({ timeout: 3000 });
});

test("clicking the button opens a new tab with HTML rendered via DOM extraction", async () => {
  const page = await openMockPage(context);
  const btn = page.locator("#ghhtml-preview-btn");
  await expect(btn).toBeVisible({ timeout: 3000 });

  const [newPage] = await Promise.all([
    context.waitForEvent("page"),
    btn.click(),
  ]);

  // window.open("", "_blank") navigates to a blob URL after the fetch completes
  await newPage.waitForURL(/^blob:/, { timeout: 5000 });
  await newPage.waitForLoadState("load");
  const bodyText = await newPage.locator("body").textContent();
  expect(bodyText).toContain("Hello from Preview");
});

test("missing file shows error banner", async () => {
  const page = await openMockPage(context, "nonexistent.html");
  const btn = page.locator("#ghhtml-preview-btn");
  await expect(btn).toBeVisible({ timeout: 3000 });

  await btn.click();
  const banner = page.locator("#ghhtml-error-banner");
  await expect(banner).toBeVisible({ timeout: 5000 });
});
