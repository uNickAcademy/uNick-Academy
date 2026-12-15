/** Local-only PostgreSQL test harness. No development packages are deployed. */
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const { PGlite } = await import(
  process.env.SIGNALS_PGLITE_MODULE || "@electric-sql/pglite"
);
const root = fileURLToPath(
  new URL("../../public/games/signals/", import.meta.url),
);
export const db = new PGlite();
await db.exec("create role anon;create role authenticated;");
await db.exec(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
await db.exec(await readFile(new URL("./deck.sql", import.meta.url), "utf8"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.endsWith("/api/command")) {
      if (req.method !== "POST") {
        res.writeHead(405);
        res.end();
        return;
      }
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) throw 0;
      }
      const { command, input, credential = "" } = JSON.parse(body);
      const result = (
        await db.query(
          "select public.signals_command($1,$2::jsonb,$3) as result",
          [command, JSON.stringify(input), credential],
        )
      ).rows[0].result;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify(result));
      return;
    }
    let file;
    if (["/games", "/games/", "/games/index.html"].includes(url.pathname))
      file = path.resolve(root, "../index.html");
    else if (
      /^\/games\/(app\.mjs|api\.mjs|engine\.mjs|config\.js|styles\.css|topics\.json|sw\.js)$/.test(
        url.pathname,
      )
    )
      file = path.resolve(root, "..", url.pathname.split("/").at(-1));
    else if (url.pathname.startsWith("/games/assets/"))
      file = path.resolve(
        root,
        "..",
        decodeURIComponent(url.pathname.slice("/games/".length)),
      );
    else if (url.pathname === "/games/navigation.css")
      file = path.resolve(root, "../navigation.css");
    else if (url.pathname === "/games/library.css")
      file = path.resolve(root, "../library.css");
    else if (
      url.pathname === "/games/library" ||
      url.pathname === "/games/library.html"
    )
      file = path.resolve(root, "../library.html");
    else {
      let relative =
        decodeURIComponent(url.pathname.replace(/^\/games\/signals\/?/, "")) ||
        "index.html";
      if (
        relative.includes("..") ||
        relative.startsWith("server/") ||
        relative.startsWith("tests/")
      ) {
        res.writeHead(404);
        res.end();
        return;
      }
      file = path.resolve(root, relative);
    }
    if (!file.startsWith(path.resolve(root, "..") + path.sep)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const data = await readFile(file);
    res.setHeader(
      "Content-Type",
      types[path.extname(file)] || "application/octet-stream",
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;font-src 'self';connect-src 'self' https://xkydfgunafxfuzsggmca.supabase.co;object-src 'none';base-uri 'self';frame-ancestors 'self'",
    );
    res.end(data);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        message:
          typeof error?.message === "string"
            ? error.message
            : "Please try again.",
      }),
    );
  }
});
server.listen(8788, "127.0.0.1", () =>
  console.log(
    "Signals test server ready at http://127.0.0.1:8788/games/signals/",
  ),
);
