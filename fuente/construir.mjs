// Arma la tienda en ../sitio. Uso: npm install && npm run construir
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { compile } from "tailwindcss";

const aqui = dirname(fileURLToPath(import.meta.url));
const src = join(aqui, "src");
const sitio = join(aqui, "..", "sitio");
const assets = join(sitio, "assets");
const navegadores = ["chrome111", "safari16.4", "firefox128"];
const requerir = createRequire(import.meta.url);

await rm(assets, { recursive: true, force: true });
await mkdir(assets, { recursive: true });

const js = await esbuild.build({
  entryPoints: { tienda: join(src, "main.tsx") },
  outdir: assets,
  bundle: true,
  splitting: true,
  format: "esm",
  minify: true,
  target: navegadores,
  jsx: "automatic",
  entryNames: "[name]-[hash]",
  chunkNames: "parte-[hash]",
  define: { "process.env.NODE_ENV": '"production"' },
  tsconfig: join(aqui, "tsconfig.json"),
  nodePaths: (process.env.NODE_PATH ?? "").split(":").filter(Boolean),
  metafile: true,
  legalComments: "none",
});
const entrada = Object.entries(js.metafile.outputs).find(([, salida]) => salida.entryPoint)?.[0].split("/").pop();

// Tailwind: se leen todas las palabras del código y solo quedan las clases que existen.
const palabras = new Set();
for (const archivo of await readdir(src, { recursive: true })) {
  if (!/\.tsx?$/.test(archivo)) continue;
  for (const palabra of (await readFile(join(src, archivo), "utf8")).split(/[\s"'`]+/)) if (palabra) palabras.add(palabra);
}
const tailwind = await compile(await readFile(join(src, "styles.css"), "utf8"), {
  base: src,
  loadStylesheet: async (id, base) => {
    const path = id === "tailwindcss" ? requerir.resolve("tailwindcss/index.css") : join(base, id);
    return { path, base: dirname(path), content: await readFile(path, "utf8") };
  },
});
const css = (await esbuild.transform(tailwind.build([...palabras]), { loader: "css", minify: true, target: navegadores })).code;
const archivoCss = `tienda-${createHash("sha256").update(css).digest("hex").slice(0, 8)}.css`;
await writeFile(join(assets, archivoCss), css);

const { url } = JSON.parse(await readFile(join(aqui, "dominio.json"), "utf8"));
const etiquetas = url
  ? `<link rel="canonical" href="${url}/">\n<meta property="og:url" content="${url}/">\n<meta property="og:image" content="${url}/app-icon-512.png">`
  : "";
const html = (await readFile(join(aqui, "index.html"), "utf8"))
  .replace("<!--css-->", archivoCss)
  .replace("<!--js-->", entrada)
  .replace("<!--dominio-->\n", etiquetas ? `${etiquetas}\n` : "");
await writeFile(join(sitio, "index.html"), html);
await writeFile(join(sitio, "version.txt"), `${entrada} ${archivoCss}\n`); // para saber qué versión está en línea
console.log({ entrada, archivoCss, kbCss: Math.round(css.length / 1024), kbJs: Object.fromEntries(Object.entries(js.metafile.outputs).map(([nombre, salida]) => [nombre.split("/").pop(), Math.round(salida.bytes / 1024)])) });
