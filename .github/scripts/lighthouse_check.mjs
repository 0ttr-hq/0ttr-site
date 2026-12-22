#!/usr/bin/env node
/**
 * Serve the static site locally and run headless Lighthouse across
 * the homepage, /blog/, and every blog post.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

const THRESHOLDS = {
  performance: Number(process.env.LH_MIN_PERFORMANCE ?? 90),
  accessibility: Number(process.env.LH_MIN_ACCESSIBILITY ?? 90),
  "best-practices": Number(process.env.LH_MIN_BEST_PRACTICES ?? 90),
  seo: Number(process.env.LH_MIN_SEO ?? 90),
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  const rel = clean.replace(/^\/+/, "");
  const full = path.resolve(ROOT, rel);
  if (!full.startsWith(ROOT)) return null;

  if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
    const idx = path.join(full, "index.html");
    return fs.existsSync(idx) ? idx : null;
  }
  if (fs.existsSync(full) && fs.statSync(full).isFile()) {
    return full;
  }
  const htmlCandidate = `${full}.html`;
  if (fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
    return htmlCandidate;
  }
  return null;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const target = resolveFile(req.url || "/");
      if (!target) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });
      fs.createReadStream(target).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function discoverRoutes() {
  const routes = ["/", "/blog/"];
  const blogDir = path.join(ROOT, "blog");
  if (fs.existsSync(blogDir)) {
    for (const entry of fs.readdirSync(blogDir).sort()) {
      if (entry.endsWith(".html") && entry !== "index.html") {
        routes.push(`/blog/${entry}`);
      }
    }
  }
  return routes;
}

function runLighthouse(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("lighthouse", args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`lighthouse exited with code ${code}`));
    });
  });
}

async function main() {
  const { server, port } = await startServer();
  const routes = discoverRoutes();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-0ttr-"));
  const rows = [];
  const failures = [];

  try {
    for (const route of routes) {
      const url = `http://127.0.0.1:${port}${route}`;
      const outPath = path.join(tmpDir, `${route.replace(/[^a-z0-9]+/gi, "_")}.json`);
      console.log(`Auditing ${route} ...`);
      await runLighthouse([
        url,
        "--chrome-flags=--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage",
        "--only-categories=performance,accessibility,best-practices,seo",
        "--output=json",
        `--output-path=${outPath}`,
        "--quiet",
      ]);

      const report = JSON.parse(fs.readFileSync(outPath, "utf-8"));
      const scores = {};
      for (const [key, minScore] of Object.entries(THRESHOLDS)) {
        const raw = report.categories?.[key]?.score;
        const score = typeof raw === "number" ? Math.round(raw * 100) : 0;
        scores[key] = score;
        if (score < minScore) {
          failures.push(`${route} ${key}: ${score} < ${minScore}`);
        }
      }
      rows.push({ route, scores });
    }
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const lines = [
    "### Lighthouse Scores",
    "",
    "| Route | Performance | Accessibility | Best Practices | SEO |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...rows.map(
      ({ route, scores }) =>
        `| \`${route}\` | ${scores.performance} | ${scores.accessibility} | ${scores["best-practices"]} | ${scores.seo} |`
    ),
    "",
  ];
  const summary = lines.join("\n");
  console.log("\n" + summary);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  }

  if (failures.length > 0) {
    console.error("Lighthouse threshold failures:");
    for (const f of failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
