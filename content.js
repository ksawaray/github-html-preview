(function () {
  "use strict";

  const path = location.pathname;
  // Match: /owner/repo/blob/branch/path/to/file.html
  const match = path.match(/^\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+\.html)$/i);
  if (!match) return;

  const [, owner, repo, branch, filePath] = match;

  injectButton(owner, repo, branch, filePath);

  function injectButton(owner, repo, branch, filePath) {
    const toolbar = findToolbar();
    if (!toolbar || document.getElementById("ghhtml-preview-btn")) return;

    const btn = document.createElement("button");
    btn.id = "ghhtml-preview-btn";
    btn.className = "ghhtml-btn";
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/>
        <path d="M0 8s3-5.5 8-5.5S16 8 16 8s-3 5.5-8 5.5S0 8 0 8zm8 3.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/>
      </svg>
      Preview HTML
    `;
    btn.title = "Render this HTML file in a new tab";
    btn.addEventListener("click", () => openPreview(owner, repo, branch, filePath));

    toolbar.prepend(btn);
  }

  function findToolbar() {
    const selectors = [
      '[data-testid="blob-header"] [role="toolbar"]',
      ".js-blob-header .d-flex",
      ".Box-header .d-flex",
      '[data-view-component="true"].d-flex.flex-items-center',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    const rawLink = document.querySelector('a[data-testid="raw-button"], a[href*="/raw/"]');
    return rawLink ? rawLink.parentElement : null;
  }

  async function openPreview(owner, repo, branch, filePath) {
    const btn = document.getElementById("ghhtml-preview-btn");
    btn.disabled = true;
    btn.textContent = "Loading…";

    // Open the window synchronously within the click handler — calling window.open
    // after an await breaks the user-gesture chain and triggers the popup blocker.
    const win = window.open("", "_blank");
    if (!win) {
      showError(new Error("Popup blocked. Please allow popups for github.com and try again."), "");
      btn.disabled = false;
      btn.textContent = "Preview HTML";
      return;
    }

    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;

    try {
      const html = await fetchContent(owner, repo, branch, filePath);

      const baseDir = rawUrl.substring(0, rawUrl.lastIndexOf("/") + 1);
      const baseTag = `<base href="${baseDir}">`;
      let injected = html.replace(/(<head[^>]*>)/i, `$1${baseTag}`);

      const engine = detectTemplateEngine(html);
      if (engine) {
        const warning = `<div style="position:sticky;top:0;z-index:9999;background:#fffbdd;border-bottom:2px solid #e3b341;padding:8px 16px;font:13px/1.5 system-ui,sans-serif;color:#633c00;">
          ⚠️ This file contains <strong>${engine}</strong> template syntax. Browsers cannot process templates, so the preview may not render correctly.
        </div>`;
        injected = injected.replace(/(<body[^>]*>)/i, `$1${warning}`);
        if (!/(<body[^>]*>)/i.test(injected)) injected = warning + injected;
      }

      // Write directly to the new tab so the preview is not tied to a blob URL.
      // Blob URLs expire when the creating document navigates away (GitHub SPA),
      // which causes ERR_FILE_NOT_FOUND after a short time.
      win.document.open();
      win.document.write(injected);
      win.document.close();
    } catch (err) {
      win.close();
      showError(err, rawUrl);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/>
          <path d="M0 8s3-5.5 8-5.5S16 8 16 8s-3 5.5-8 5.5S0 8 0 8zm8 3.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/>
        </svg>
        Preview HTML
      `;
    }
  }

  // Fetch strategy:
  // 1. raw.githubusercontent.com directly — works for public repos, no auth needed.
  // 2. github.com/raw/ with credentials:'same-origin' — works for private repos.
  //    Same-origin cookies are sent to github.com, which redirects to a CDN URL with
  //    a time-limited token. cookies are NOT forwarded to the cross-origin CDN hop, so
  //    the CDN's Access-Control-Allow-Origin:* remains valid (browsers only block
  //    wildcard ACAO when credentials are included in the cross-origin request itself).
  // 3. DOM extraction — last resort. GitHub's React viewer uses virtual scrolling, so
  //    only on-screen lines exist in the DOM; content scrolled out of view is missing,
  //    which can drop closing tags like </style> and corrupt the preview.
  async function fetchContent(owner, repo, branch, filePath) {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;

    // Step 1: public raw
    try {
      const res = await fetch(rawUrl);
      if (res.ok) return res.text();
    } catch (_) {}

    // Step 2: private repo — authenticated redirect via github.com/raw/
    try {
      const res = await fetch(
        `https://github.com/${owner}/${repo}/raw/${branch}/${filePath}`,
        { credentials: "same-origin" }
      );
      if (res.ok) return res.text();
    } catch (_) {}

    // Step 3: DOM extraction (already rendered on the page)
    const domContent = extractFromDOM();
    if (domContent) return domContent;

    throw new Error("Could not retrieve file content. Make sure you are logged in to GitHub.");
  }

  // Reconstruct raw HTML from GitHub's syntax-highlighted line elements.
  // textContent strips span wrappers and decodes HTML entities correctly.
  function extractFromDOM() {
    const lines = document.querySelectorAll(".blob-code-inner");
    if (lines.length > 0) {
      return Array.from(lines).map((el) => el.textContent).join("\n");
    }
    // New React-based code viewer (2024+)
    const codeEl = document.querySelector(".react-code-lines");
    if (codeEl) {
      const lineEls = codeEl.querySelectorAll(".react-code-line-contents");
      if (lineEls.length > 0) {
        return Array.from(lineEls).map((el) => el.textContent).join("\n");
      }
      // innerText adds \n at block-element boundaries (each line div),
      // so the result preserves line structure even if the class name above
      // doesn't match GitHub's current DOM.
      return codeEl.innerText;
    }

    return null;
  }

  function detectTemplateEngine(html) {
    if (/\{%-?\s|\{#|\{\{/.test(html)) return "Jinja2 / Django";
    if (/<%[^@]|<%=/.test(html)) return "ERB / JSP";
    return null;
  }

  function showError(err, rawUrl) {
    const existing = document.getElementById("ghhtml-error-banner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "ghhtml-error-banner";
    banner.className = "ghhtml-error-banner";

    banner.innerHTML = `
      <strong>HTML Preview:</strong> ${escapeHtml(err.message)}
      <button class="ghhtml-dismiss" title="Dismiss">✕</button>
    `;
    banner.querySelector(".ghhtml-dismiss").addEventListener("click", () => banner.remove());

    const anchor = document.querySelector(".Box, .repository-content");
    if (anchor) anchor.insertAdjacentElement("beforebegin", banner);
  }

  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // Re-inject whenever the button is missing — covers both:
  //   (a) GitHub React re-rendering the toolbar after initial load (button disappears)
  //   (b) SPA client-side navigation to another HTML file
  let lastPath = location.pathname;
  let reinjectTimer = null;

  const observer = new MutationObserver(() => {
    // Debounce to avoid running on every micro-mutation
    clearTimeout(reinjectTimer);
    reinjectTimer = setTimeout(() => {
      const currentMatch = location.pathname.match(
        /^\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+\.html)$/i
      );
      if (!currentMatch) return;

      const [, o, r, b, f] = currentMatch;

      // SPA navigation to a different page — update lastPath
      if (location.pathname !== lastPath) {
        lastPath = location.pathname;
      }

      // Re-inject if the button was removed by React re-render
      if (!document.getElementById("ghhtml-preview-btn")) {
        injectButton(o, r, b, f);
      }
    }, 300);
  });

  observer.observe(document.body, { childList: true, subtree: true });
})();
