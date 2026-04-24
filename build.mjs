import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.join(__dirname, "src");
const srcHtmlPath = path.join(srcDir, "index.html");
const distDir = path.join(__dirname, "dist");
const distHtmlPath = path.join(distDir, "index.html");

function stripHtmlComments(source) {
  return source.replace(/<!--[\s\S]*?-->/g, "");
}

function minifyHtml(source) {
  return stripHtmlComments(source)
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function compileStyles(html) {
  const hrefs = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)">\s*/g)].map((match) => match[1]);
  const cssChunks = await Promise.all(
    hrefs.map(async (href) => readFile(path.join(srcDir, href.replace(/^\.\//, "")), "utf8")),
  );
  const cssBundle = cssChunks.join("\n");
  const result = await transform(cssBundle, {
    loader: "css",
    minify: true,
    legalComments: "none",
  });
  return result.code.trim();
}

async function compileScripts(html) {
  const srcs = [...html.matchAll(/<script\s+src="([^"]+)"><\/script>\s*/g)].map((match) => match[1]);
  const jsChunks = await Promise.all(
    srcs.map(async (src) => readFile(path.join(srcDir, src.replace(/^\.\//, "")), "utf8")),
  );
  const jsBundle = jsChunks.join("\n");
  const result = await transform(jsBundle, {
    loader: "js",
    minify: true,
    target: "es2020",
    format: "iife",
    legalComments: "none",
  });
  return result.code.trim();
}

async function build() {
  let html = await readFile(srcHtmlPath, "utf8");
  const css = await compileStyles(html);
  const js = await compileScripts(html);

  html = html.replace(/<link\s+rel="stylesheet"\s+href="[^"]+">\s*/g, "");
  html = html.replace(/<script\s+src="[^"]+"><\/script>\s*/g, "");
  html = html.replace("</head>", `<style>${css}</style></head>`);
  html = html.replace("</body>", `<script>${js}</script></body>`);
  html = minifyHtml(html);

  await mkdir(distDir, { recursive: true });
  await writeFile(distHtmlPath, html + "\n", "utf8");
  process.stdout.write(`Built ${path.relative(__dirname, distHtmlPath)}\n`);
}

build().catch((error) => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
