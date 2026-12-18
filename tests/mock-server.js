const http = require("http");

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head><title>Test Page</title></head>
<body><h1>Hello from Preview</h1><p>Extension is working!</p></body>
</html>`;

// Mimics a GitHub blob page with .blob-code-inner table rows.
// When hasCode is false, the table is empty — used to test DOM extraction failure.
function githubBlobPage(owner, repo, branch, filePath, hasCode = true) {
  const lines = SAMPLE_HTML.split("\n");
  const lineElements = !hasCode
    ? ""
    : lines
    .map(
      (line, i) => `
    <tr>
      <td class="blob-num" data-line-number="${i + 1}"></td>
      <td class="blob-code blob-code-inner">${escapeHtml(line)}</td>
    </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <title>${filePath} - ${owner}/${repo}</title>
</head>
<body>
  <div class="repository-content">
    <div class="Box">
      <div class="Box-header d-flex flex-items-center" data-view-component="true">
        <div class="d-flex flex-items-center" role="toolbar">
          <a href="/${owner}/${repo}/raw/${branch}/${filePath}" data-testid="raw-button">Raw</a>
        </div>
      </div>
      <table class="highlight">
        <tbody>${lineElements}</tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function createServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");

    const blobMatch = url.pathname.match(
      /^\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+\.html)$/i
    );
    if (blobMatch) {
      const [, owner, repo, branch, filePath] = blobMatch;
      // nonexistent.html has no code rows — simulates DOM extraction failure
      const hasCode = !filePath.includes("nonexistent");
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(githubBlobPage(owner, repo, branch, filePath, hasCode));
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  return server;
}

module.exports = { createServer, SAMPLE_HTML };
