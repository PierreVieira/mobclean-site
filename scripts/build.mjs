// Writes the site to dist/: the landing and the two legal pages in each language, from src/, strings/<language>.json and
// static/legal/, plus static/ as it is, and what AI agents read instead (scripts/agents.mjs).
// A page is complete in its own language before any script runs, at its own address, so search engines index each one.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { llmsTxt, markdown } from "./agents.mjs";
import { legal } from "./legal.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

export const ORIGIN = "https://mobclean.app";
export const REPO = "https://github.com/PierreVieira/mobclean";
// False until mobclean 1.0.0 is out: the pages then say it is coming, instead of offering a download and commands that
// don't work yet. RELEASED=true in the environment shows how they look after it.
export const RELEASED = process.env.RELEASED ? process.env.RELEASED === "true" : false;
export const LANGUAGES = [
  { code: "en", path: "/", name: "English" },
  { code: "pt-BR", path: "/pt-br/", name: "Português (Brasil)" },
  { code: "es", path: "/es/", name: "Español" },
];

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text) => text.replace(/[&<>"]/g, (c) => ESCAPES[c]);

// {{key}} is a string of the page's language, escaped; {{gb 2.1}} a size with its decimal separator;
// {{#released}}…{{/released}} and {{#soon}}…{{/soon}} stay or go by RELEASED; {{> name}} a block
// built here, or the template src/parts/<name>.html. An unknown key stops the build.
function render(template, language, strings, blocks) {
  const kept = template.replace(/\{\{#(released|soon)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, when, text) => ((when === "released") === RELEASED ? text : ""));
  if (/\{\{[#/]/.test(kept)) throw new Error("A {{#released}} or {{#soon}} is left open or inside another one");
  return kept.replace(/\{\{(>?)\s*([\w.-]+)(?:\s+([\w.]+))?\s*\}\}/g, (_, block, key, value) => {
    if (block) return blocks[key] ?? render(read(`src/parts/${key}.html`).trimEnd(), language, strings, blocks);
    if (key === "gb") {
      const size = Number(value).toLocaleString(language.code, { minimumFractionDigits: 1 });
      return escape(strings["app.gb"].replace("{n}", size));
    }
    if (!(key in strings)) throw new Error(`strings/${language.code}.json has no "${key}"`);
    return escape(strings[key]);
  });
}

// Where a page is, in which other languages, and the card a shared link shows.
function addresses(page, language, strings, { title, description }) {
  const url = ORIGIN + language.path + page;
  const meta = {
    "og:type": "website", "og:site_name": "mobclean", "og:title": title, "og:description": description, "og:url": url,
    "og:locale": { en: "en_US", "pt-BR": "pt_BR", es: "es_ES" }[language.code],
    "og:image": `${ORIGIN}/social/${language.code}.png`, "og:image:width": 1200, "og:image:height": 630, "og:image:alt": escape(strings["social.alt"]),
  };
  return [
    `<link rel="canonical" href="${url}">`,
    ...[...LANGUAGES, { code: "x-default", path: "/" }].map((l) => `<link rel="alternate" hreflang="${l.code}" href="${ORIGIN}${l.path}${page}">`),
    ...Object.entries(meta).map(([property, content]) => `<meta property="${property}" content="${content}">`),
    '<meta name="twitter:card" content="summary_large_image">',
  ].join("\n");
}

// A page's Markdown, by its address from the site's root.
const markdownOf = (page, language) => (page === "privacy" || page === "terms" ? `/legal/${page}.${language.code}.md` : `${language.path}${page || "index"}.md`);

export function build() {
  const dist = join(root, "dist");
  // `wrangler dev` may be building at the same time.
  rmSync(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  cpSync(join(root, "static"), dist, { recursive: true });
  for (const file of ["site.css", "site.js", "demo.js", "analytics.js"]) cpSync(join(root, "src", file), join(dist, file));
  const boot = `<script>${read("src/boot.js").trim()}</script>`;
  const shapes = {};

  for (const language of LANGUAGES) {
    const strings = JSON.parse(read(`strings/${language.code}.json`));
    // The two casks of the tap: the app, with the command inside it, and the command alone.
    const brew = (cask) => render(read("src/parts/command.html").trimEnd().replaceAll("%cask%", cask), language, strings, {});
    // page: its address after the language's path; "" is the landing.
    const write = (page, template, blocks) => {
      // The page not found has no address of its own: its language picker goes to the landing.
      const at = page === "404" ? "" : page;
      const links = [`<a href="/${at}" data-lang="system">${escape(strings["language.system"])}</a>`];
      for (const l of LANGUAGES) {
        const current = l.code === language.code ? ' aria-current="true"' : "";
        links.push(`<a href="${l.path}${at}" hreflang="${l.code}" lang="${l.code}" data-lang="${l.code}"${current}>${l.name}</a>`);
      }
      const html = render(read(template), language, strings, {
        lang: language.code,
        name: language.name,
        home: language.path,
        "cli-current": page === "cli" ? ' aria-current="page"' : "",
        repo: REPO,
        // What src/demo.js writes as the demo changes.
        "demo-strings": JSON.stringify(Object.fromEntries(Object.entries(strings).filter(([key]) => /^demo\.|^app\.gb$/.test(key)))).replaceAll("<", "\\u003c"),
        "brew-app": brew("mobclean"),
        "brew-cli": brew("mobclean-cli"),
        boot,
        languages: links.join(""),
        addresses: page === "404" ? '<meta name="robots" content="noindex">' : addresses(page, language, strings, blocks),
        // The same page for a program: no page not found has one.
        markdown: page === "404" ? "" : `<link rel="alternate" type="text/markdown" href="${markdownOf(page, language)}">`,
        ...blocks,
      });
      mkdirSync(join(dist, language.path), { recursive: true });
      writeFileSync(join(dist, language.path, `${page || "index"}.html`), html);
      if (page === "" || page === "cli") {
        // A link to a page goes to its Markdown; one to a place in this same page, nowhere.
        const link = (href) => {
          if (!href.startsWith("/")) return href.startsWith("#") ? null : href;
          return ORIGIN + markdownOf(href.slice(language.path.length), language);
        };
        writeFileSync(join(dist, markdownOf(page, language)), markdown(html, link));
      }
    };

    write("404", "src/404.html", { title: escape(`${strings["lost.title"]} · mobclean`), description: escape(strings["lost.body"]) });
    write("", "src/index.html", { title: escape(strings.title), description: escape(strings.description) });
    write("cli", "src/cli.html", { title: escape(`${strings["cli.title"]} · mobclean`), description: escape(strings["cli.meta"]) });
    if (language.code === "en") {
      const command = (cask) => read("src/parts/command.html").match(/<span data-command>([^<]+)</)[1].replaceAll("%cask%", cask);
      const install = { app: command("mobclean"), cli: command("mobclean-cli") };
      writeFileSync(join(dist, "llms.txt"), llmsTxt(strings, { origin: ORIGIN, repo: REPO, languages: LANGUAGES, released: RELEASED, install }));
    }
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

  const urls = ["", "cli", "privacy", "terms"].flatMap((page) => LANGUAGES.map((l) => `  <url><loc>${ORIGIN}${l.path}${page}</loc></url>`));
  writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
  writeFileSync(join(dist, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
