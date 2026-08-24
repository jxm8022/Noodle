import { promises as fs } from "node:fs";
import path from "node:path";

// Dev-only API that persists trivia edits from the Editor page into
// public/data. It is a Vite dev-server plugin, so it is NOT part of the
// production build (Firebase Hosting is static and read-only). In production
// the Editor falls back to downloading the generated JSON.
export default function dataApi() {
  const dataDir = path.resolve(process.cwd(), "public/data");

  // Only allow writing .json files inside public/data (no path traversal).
  function safeTarget(rel) {
    if (typeof rel !== "string" || !rel) return null;
    const target = path.resolve(dataDir, rel);
    if (target !== dataDir && !target.startsWith(dataDir + path.sep)) return null;
    if (!target.endsWith(".json")) return null;
    return target;
  }

  return {
    name: "noodle-data-api",
    configureServer(server) {
      server.middlewares.use("/api/write", async (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          return res.end(JSON.stringify({ error: "Method Not Allowed" }));
        }
        try {
          let body = "";
          for await (const chunk of req) body += chunk;
          const { path: rel, data } = JSON.parse(body || "{}");
          const target = safeTarget(rel);
          if (!target) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ error: "Invalid path" }));
          }
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.writeFile(target, JSON.stringify(data, null, 2) + "\n", "utf8");
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: true, path: rel }));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String((e && e.message) || e) }));
        }
      });
    },
  };
}
