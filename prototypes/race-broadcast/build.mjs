import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "../../frontend");
const require = createRequire(path.join(frontend, "package.json"));
const esbuild = require("esbuild");
const postcss = require("postcss");
const tailwind = require("tailwindcss");
const loadConfig = require("tailwindcss/loadConfig");
const ui = path.join(here, "new-ui");
const logo = await fs.readFile(
  path.join(frontend, "public/Kdafik_Racing_logo.svg"),
  "utf8",
);
const logoUri = `data:image/svg+xml,${encodeURIComponent(logo)}`;
const result = await esbuild.build({
  absWorkingDir: frontend,
  entryPoints: [path.join(ui, "App.tsx")],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  loader: { ".svg": "text" },
  platform: "browser",
  target: ["es2022"],
  jsx: "automatic",
  nodePaths: [path.join(frontend, "node_modules")],
  alias: { "@": path.join(frontend, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
  metafile: true,
  plugins: [
    {
      name: "inline-existing-project-logo",
      setup(build) {
        build.onLoad(
          { filter: /[\\/]shared[\\/]ui[\\/]KdafikLogo\.tsx$/ },
          async (args) => ({
            contents: (await fs.readFile(args.path, "utf8")).replace(
              'src="/Kdafik_Racing_logo.svg"',
              `src="${logoUri}"`,
            ),
            loader: "tsx",
          }),
        );
      },
    },
  ],
});
const config = loadConfig(path.join(frontend, "tailwind.config.ts"));
const css = await postcss([
  tailwind({
    ...config,
    content: [
      path.join(ui, "*.{ts,tsx}").replaceAll("\\", "/"),
      path.join(frontend, "src/shared/ui/**/*.{ts,tsx}").replaceAll("\\", "/"),
      path
        .join(frontend, "src/pages/live-race/ui/LiveTireIndicator.tsx")
        .replaceAll("\\", "/"),
      path
        .join(frontend, "src/pages/live-race/ui/liveTires.ts")
        .replaceAll("\\", "/"),
    ],
  }),
]).process(
  await fs.readFile(path.join(frontend, "src/styles/globals.css"), "utf8"),
  { from: path.join(frontend, "src/styles/globals.css") },
);
const custom = await fs.readFile(path.join(ui, "styles.css"), "utf8");
const script = result.outputFiles[0].text.replaceAll("</script", "<\\/script");
const html = `<!doctype html>\n<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><link rel="icon" href="${logoUri}"><title>Гонка — Kdafik Racing Manager · Демо графики</title><style>${css.css}\n${custom}</style></head><body><div id="root"></div><noscript>Для демонстрации включите JavaScript. Интернет и сервер не нужны.</noscript><script>${script}</script></body></html>\n`;
await fs.writeFile(path.join(here, "index.html"), html);
for (const filename of [
  "Italia1.svg",
  "Italia1_traektory.svg",
  "Italia1_pit.svg",
  "Italia1_curb.svg",
]) {
  await fs.copyFile(
    path.resolve(here, "../../docs/tracks", filename),
    path.join(here, filename),
  );
}
const reused = Object.keys(result.metafile.inputs).filter(
  (p) => p.includes("src/shared/") || p.includes("src/pages/live-race/"),
);
console.log(`Standalone index.html: ${Buffer.byteLength(html)} bytes`);
console.log("Project source included directly:\n" + reused.join("\n"));
