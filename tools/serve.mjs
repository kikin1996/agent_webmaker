// Lokální server pro vývoj webu + ukládání z editoru souřadnic pater.
// Použití: node tools/serve.mjs   → http://localhost:5500
// POST /__save-souradnice uloží JSON do tools/souradnice-pater.json
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { join, normalize, extname, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT) || 5500;
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".pdf": "application/pdf", ".webp": "image/webp"
};

http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/__save-souradnice") {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 200_000) { res.writeHead(413); return res.end(); }
    }
    try {
      const data = JSON.parse(body);
      await writeFile(join(root, "tools", "souradnice-pater.json"), JSON.stringify(data, null, 2) + "\n");
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end('{"ok":true}');
    } catch {
      res.writeHead(400); return res.end('{"ok":false}');
    }
  }

  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  const file = join(root, normalize(p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
