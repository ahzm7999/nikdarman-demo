import http from "http";
import fs from "fs";
import path from "path";

const PORT = Number(process.env.PORT || 3007);
const BASE_PATH = "/nikdarman-demo";
const OUT_DIR = path.join(process.cwd(), "out");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url || "/", `http://localhost:${PORT}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === "/" || pathname === BASE_PATH) {
    res.writeHead(302, { Location: `${BASE_PATH}/` });
    res.end();
    return;
  }

  if (!pathname.startsWith(`${BASE_PATH}/`)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`404 Not Found (Outside basePath ${BASE_PATH}): ${pathname}`);
    return;
  }

  // Strip basePath prefix and normalize any accidental double slashes so we can catch or serve cleanly
  const relativeSubpath = pathname.slice(BASE_PATH.length);
  let targetPath = path.join(OUT_DIR, relativeSubpath);

  // Prevent path traversal
  if (!targetPath.startsWith(OUT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
    targetPath = path.join(targetPath, "index.html");
  } else if (!fs.existsSync(targetPath) && fs.existsSync(`${targetPath}.html`)) {
    targetPath = `${targetPath}.html`;
  }

  if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
    const notFoundPage = path.join(OUT_DIR, "404.html");
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    if (fs.existsSync(notFoundPage)) {
      res.end(fs.readFileSync(notFoundPage));
    } else {
      res.end(`404 Not Found: ${pathname}`);
    }
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(targetPath).pipe(res);
});

server.listen(PORT, () => {
  console.log(
    `✔ Static GitHub Pages simulator serving out/ at http://localhost:${PORT}${BASE_PATH}/`
  );
});
