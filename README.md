# github-html-preview

A Chrome extension that adds a **Preview HTML** button to GitHub's file viewer. Click it to render any `.html` file in a new tab — no token required.

![Toolbar button](tests/toolbar-wide.png)

## Features

- **Public repos** — fetches the raw file directly, no authentication needed
- **Private repos** — extracts HTML from the syntax-highlighted code viewer already on the page, so no extra permissions or login steps are required
- **Template detection** — shows a warning banner when the file contains Jinja2, Django, ERB, or JSP template syntax that the browser cannot process
- **Relative path resolution** — injects a `<base>` tag so linked CSS, images, and scripts resolve correctly against GitHub's raw file URL
- **Dark mode** support
- Survives GitHub's React re-renders and SPA navigation between files

## How it works

When you click **Preview HTML**, the extension tries two strategies in order:

1. **Raw fetch** — `GET https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}` (succeeds for public repos without authentication)
2. **DOM extraction** — reconstructs the source from GitHub's syntax-highlighted code viewer (`.react-code-lines`); works for any file you can already view in your browser, including private repos

The result is served as a UTF-8 blob URL opened in a new tab.

> **Why not render inline like the Code / Blame tabs?**  
> GitHub's `Content-Security-Policy` limits `frame-src` to specific origins and explicitly blocks `blob:` URLs in iframes, so inline rendering is not possible without modifying response headers.

## Installation

The extension is not yet on the Chrome Web Store. Load it manually:

1. Clone this repository
   ```bash
   git clone https://github.com/ksawaray/github-html-preview.git
   ```
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the cloned folder
5. Navigate to any `.html` file on GitHub and click **Preview HTML**

## Development

### Requirements

- [Nix](https://nixos.org/) — provides Node.js and Playwright browsers in a reproducible environment

### Running tests

```bash
nix-shell shell.nix --run "npx playwright test tests/extension.spec.js tests/github-live.spec.js"
```

| Test file | What it covers |
|-----------|----------------|
| `tests/extension.spec.js` | Button injection, DOM extraction, error banner — against a local mock server |
| `tests/github-live.spec.js` | Button visibility and preview rendering on real GitHub pages (public repo + Jinja2 template) |
| `tests/inspect-dom.spec.js` | Utility: dumps GitHub's code viewer DOM to find updated selectors after a GitHub UI change |
| `tests/screenshot.spec.js` | Utility: captures a toolbar screenshot for visual inspection |
| `tests/csp-check.spec.js` | Documents that GitHub's CSP blocks blob iframes |

## License

MIT
