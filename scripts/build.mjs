// Writes the site to dist/: one page per language, from src/index.html and strings/<language>.json, plus static/ as it is.
// A page is complete in its own language before any script runs, at its own address, so search engines index each one.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

export const ORIGIN = "https://mobclean.app";
export const LANGUAGES = [
  { code: "en", path: "/", short: "EN", name: "English" },
  { code: "pt-BR", path: "/pt-br/", short: "PT", name: "Português (Brasil)" },
  { code: "es", path: "/es/", short: "ES", name: "Español" },
];

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text) => text.replace(/[&<>"]/g, (c) => ESCAPES[c]);

// {{key}} is a string of the page's language, escaped; {{gb 2.1}} a size with its decimal separator; {{> name}} a block
// built here. An unknown key stops the build.
function render(template, language, strings, blocks) {
  return template.replace(/\{\{(>?)\s*([\w.-]+)(?:\s+([\w.]+))?\s*\}\}/g, (_, block, key, value) => {
    if (block) {
      if (!(key in blocks)) throw new Error(`No block "${key}"`);
      return blocks[key];
    }
    if (key === "gb") {
      const size = Number(value).toLocaleString(language.code, { minimumFractionDigits: 1 });
      return escape(strings["app.gb"].replace("{n}", size));
    }
    if (!(key in strings)) throw new Error(`strings/${language.code}.json has no "${key}"`);
    return escape(strings[key]);
  });
}

export function build() {
  const dist = join(root, "dist");
  rmSync(dist, { recursive: true, force: true });
  cpSync(join(root, "static"), dist, { recursive: true });
  for (const file of ["site.css", "site.js"]) cpSync(join(root, "src", file), join(dist, file));

  const template = read("src/index.html");
  const alternates = [
    ...LANGUAGES.map((l) => `<link rel="alternate" hreflang="${l.code}" href="${ORIGIN}${l.path}">`),
    `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/">`,
  ].join("\n");
  for (const language of LANGUAGES) {
    const strings = JSON.parse(read(`strings/${language.code}.json`));
    const languages = LANGUAGES.map((l) => {
      const current = l.code === language.code ? ' aria-current="page"' : "";
      return `<a href="${l.path}" hreflang="${l.code}" lang="${l.code}" data-lang="${l.code}" aria-label="${l.name}"${current}>${l.short}</a>`;
    }).join("");
    const html = render(template, language, strings, {
      lang: language.code,
      path: language.path,
      url: ORIGIN + language.path,
      boot: `<script>${read("src/boot.js").trim()}</script>`,
      alternates,
      languages,
    });
    mkdirSync(join(dist, language.path), { recursive: true });
    writeFileSync(join(dist, language.path, "index.html"), html);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
