const { test, chromium } = require("@playwright/test");
const path = require("path");

const EXTENSION_PATH = path.resolve(__dirname, "..");
const URL = "https://github.com/mdn/learning-area/blob/main/html/introduction-to-html/getting-started/index.html";

// Utility test to verify that GitHub's CSP blocks blob iframes.
// This documents why inline rendering is not feasible without modifying CSP headers.
test("GitHub CSP blocks blob iframes", async () => {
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

  const cspErrors = [];
  page.on("console", msg => {
    if (msg.type() === "error" && msg.text().includes("Content Security Policy")) {
      cspErrors.push(msg.text());
    }
  });

  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);

  const result = await page.evaluate(() => {
    const html = "<html><body><h1>test</h1></body></html>";
    const blob = new Blob([html], { type: "text/html" });
    const blobUrl = URL.createObjectURL(blob);

    const iframe = document.createElement("iframe");
    iframe.src = blobUrl;
    iframe.style.cssText = "width:100%;height:300px;border:1px solid red;";
    document.body.prepend(iframe);

    return { blobUrl };
  });

  await page.waitForTimeout(2000);

  const iframeLoaded = await page.evaluate(() => {
    const iframe = document.querySelector("iframe");
    try {
      return {
        src: iframe?.src,
        contentDocTitle: iframe?.contentDocument?.title ?? "blocked",
        readyState: iframe?.contentDocument?.readyState ?? "blocked",
      };
    } catch (e) {
      return { error: e.message };
    }
  });

  console.log("blob URL:", result.blobUrl);
  console.log("iframe load result:", iframeLoaded);
  console.log("CSP errors:", cspErrors.length > 0 ? cspErrors : "none");

  await page.screenshot({ path: "tests/csp-check.png" });
  await context.close();
});
