/** Ephemeral local PostgreSQL plus the public static site; no production data. */
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const { PGlite } = await import(
  process.env.SHOPPING_PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
await db.exec("create role anon;create role authenticated;");
await db.exec(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
await db.exec(
  await readFile(new URL("./catalogue.sql", import.meta.url), "utf8"),
);
const root = fileURLToPath(new URL("../../public/", import.meta.url));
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
http
  .createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://localhost");
      if (u.pathname === "/games/shopping/api/command") {
        let body = "";
        for await (const x of req) {
          body += x;
          if (body.length > 8192) throw 0;
        }
        const { command, input, credential = "" } = JSON.parse(body);
        const out = (
          await db.query("select public.shopping_command($1,$2::jsonb,$3) r", [
            command,
            JSON.stringify(input),
            credential,
          ])
        ).rows[0].r;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(out));
        return;
      }
      const aliases = {
        "/games": "/games/index.html",
        "/games/shopping": "/games/shopping/index.html",
        "/games/shopping/": "/games/shopping/index.html",
        "/games/library": "/games/library.html",
      };
      const file = path.resolve(
        root,
        "." + decodeURIComponent(aliases[u.pathname] || u.pathname),
      );
      if (!file.startsWith(root) || u.pathname.includes("..")) {
        res.writeHead(404);
        res.end();
        return;
      }
      const bytes = await readFile(file);
      res.setHeader(
        "Content-Type",
        types[path.extname(file)] || "application/octet-stream",
      );
      res.setHeader("Cache-Control", "no-store");
      if (u.pathname.endsWith("/sw.js"))
        res.setHeader("Service-Worker-Allowed", "/games/shopping");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;font-src 'self';connect-src 'self' https://xkydfgunafxfuzsggmca.supabase.co;object-src 'none';base-uri 'self';frame-ancestors 'self'",
      );
      res.end(bytes);
    } catch (e) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: e?.message || "Please try again." }));
    }
  })
  .listen(8790, "127.0.0.1", () =>
    console.log("Shop ready at http://127.0.0.1:8790/games/shopping/"),
  );
