/**
 * Serves the web build in ../dist the way the Pi will: real files as they are,
 * every other path gets index.html so links like /order/7 still open.
 *
 *   npm run build:web
 *   node hosting/serve-dist.js          (port 8090, or set PORT)
 *
 * No packages needed, only Node itself.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "dist");
const PORT = Number(process.env.PORT) || 8090;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function send(res, file) {
  const ext = path.extname(file).toLowerCase();
  const longCache = file.includes(`${path.sep}_expo${path.sep}`) || file.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "Cache-Control": longCache ? "public, max-age=31536000, immutable" : "no-cache",
  });
  fs.createReadStream(file).pipe(res);
}

http
  .createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    } catch {
      urlPath = "/";
    }
    const file = path.join(ROOT, urlPath);
    // Never serve anything outside dist
    if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) return send(res, file);
    send(res, path.join(ROOT, "index.html"));
  })
  .listen(PORT, () => console.log(`Fuel Depot web build on http://localhost:${PORT}`));
