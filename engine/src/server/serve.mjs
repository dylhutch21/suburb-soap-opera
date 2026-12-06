// Minimal static server for the scene host (no dependencies).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { paths, SERVER_PORT } from "../config.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".wav": "audio/wav", ".png": "image/png", ".css": "text/css", ".srt": "text/plain" };
const MOUNTS = [["/vendor/three/", paths.three], ["/build/", paths.build], ["/assets/", path.join(paths.web, "..", "assets")], ["/", paths.web]];

export function startServer(port = Number(process.env.PORT || SERVER_PORT)) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const [prefix, dir] = MOUNTS.find(([p]) => url.startsWith(p));
    let file = path.join(dir, url.slice(prefix.length) || "index.html");
    if (!file.startsWith(dir)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end("not found"); return; }
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startServer();
  console.log(`Preview: http://127.0.0.1:${SERVER_PORT}/?ep=ep001-biscuit`);
}
