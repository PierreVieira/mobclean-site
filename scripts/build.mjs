// Writes the site to dist/: the landing and the two legal pages in each language, from src/, strings/<language>.json and
// static/legal/, plus static/ as it is.
// A page is complete in its own language before any script runs, at its own address, so search engines index each one.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { legal } from "./legal.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

export const ORIGIN = "https://mobclean.app";
export const REPO = "https://github.com/PierreVieira/mobclean";
export const LANGUAGES = [
  { code: "en", path: "/", name: "English" },
  { code: "pt-BR", path: "/pt-br/", name: "Português (Brasil)" },
  { code: "es", path: "/es/", name: "Español" },
];

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text) => text.replace(/[&<>"]/g, (c) => ESCAPES[c]);

// {{key}} is a string of the page's language, escaped; {{gb 2.1}} a size with its decimal separator; {{> name}} a block
// built here, or the template src/parts/<name>.html. An unknown key stops the build.
function render(template, language, strings, blocks) {
  return template.replace(/\{\{(>?)\s*([\w.-]+)(?:\s+([\w.]+))?\s*\}\}/g, (_, block, key, value) => {
    if (block) return blocks[key] ?? render(read(`src/parts/${key}.html`).trimEnd(), language, strings, blocks);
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
  // `wrangler dev` may be building at the same time.
  rmSync(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  cpSync(join(root, "static"), dist, { recursive: true });
  for (const file of ["site.css", "site.js", "demo.js"]) cpSync(join(root, "src", file), join(dist, file));
  const boot = `<script>${read("src/boot.js").trim()}</script>`;
  const shapes = {};

  for (const language of LANGUAGES) {
    const strings = JSON.parse(read(`strings/${language.code}.json`));
    // The two casks of the tap: the app, with the command inside it, and the command alone.
    const brew = (cask) => render(read("src/parts/command.html").trimEnd().replaceAll("%cask%", cask), language, strings, {});
    // page: its address after the language's path; "" is the landing.
    const write = (page, template, blocks) => {
      const links = [`<a href="/${page}" data-lang="system">${escape(strings["language.system"])}</a>`];
      for (const l of LANGUAGES) {
        const current = l.code === language.code ? ' aria-current="true"' : "";
        links.push(`<a href="${l.path}${page}" hreflang="${l.code}" lang="${l.code}" data-lang="${l.code}"${current}>${l.name}</a>`);
      }
      const html = render(read(template), language, strings, {
        lang: language.code,
        name: language.name,
        home: language.path,
        url: ORIGIN + language.path + page,
        repo: REPO,
        // What src/demo.js writes as the demo changes.
        "demo-strings": JSON.stringify(Object.fromEntries(Object.entries(strings).filter(([key]) => /^demo\.|^app\.gb$/.test(key)))).replaceAll("<", "\\u003c"),
        "brew-app": brew("mobclean"),
        "brew-cli": brew("mobclean-cli"),
        boot,
        languages: links.join(""),
        alternates: [...LANGUAGES, { code: "x-default", path: "/" }]
          .map((l) => `<link rel="alternate" hreflang="${l.code}" href="${ORIGIN}${l.path}${page}">`).join("\n"),
        ...blocks,
      });
      mkdirSync(join(dist, language.path), { recursive: true });
      writeFileSync(join(dist, language.path, `${page || "index"}.html`), html);
    };

    write("", "src/index.html", { title: escape(strings.title), description: escape(strings.description) });
    for (const page of ["privacy", "terms"]) {
      const file = `static/legal/${page}.${language.code}.md`;
      const text = legal(read(file), { file, home: language.path, escape });
      // Every language says the same: the same date, sections and blocks, in the same order.
      shapes[page] ??= text.shape;
      if (shapes[page] !== text.shape) throw new Error(`${file}: its date, sections or blocks aren't the English text's`);
      const date = new Date(text.updated).toLocaleDateString(language.code, { dateStyle: "long", timeZone: "UTC" });
      const updated = escape(strings["legal.updated"].replace("{date}", date));
      write(page, "src/legal.html", {
        title: escape(`${text.title} · mobclean`),
        description: escape(strings[`legal.${page}`]),
        text: `<h1>${escape(text.title)}</h1>\n<p class="updated"><time datetime="${text.updated}">${updated}</time></p>\n${text.body}\n`,
      });
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
