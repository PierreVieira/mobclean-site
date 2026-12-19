// What the built pages must hold: complete translations, links that lead somewhere, and the same texts in each language.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { LANGUAGES, ORIGIN, RELEASED } from "../scripts/build.mjs";
import { legal } from "../scripts/legal.mjs";

const read = (path) => readFileSync(path, "utf8");
const strings = Object.fromEntries(LANGUAGES.map((l) => [l.code, JSON.parse(read(`strings/${l.code}.json`))]));
const pages = LANGUAGES.flatMap((l) => ["", "cli", "privacy", "terms"].map((page) => ({ page, path: l.path + page, language: l })));
const fileOf = (path) => join("dist", path.endsWith("/") ? `${path}index.html` : `${path}.html`);

test("every language has the same strings, none empty", () => {
  for (const [code, own] of Object.entries(strings)) {
    assert.deepEqual(Object.keys(own).sort(), Object.keys(strings.en).sort(), code);
    for (const [key, text] of Object.entries(own)) assert.ok(text.trim(), `${code} ${key} is empty`);
    for (const [key, text] of Object.entries(own)) {
      assert.deepEqual(text.match(/\{\w+\}/g), strings.en[key].match(/\{\w+\}/g), `${code} ${key}: its {placeholders}`);
    }
  }
});

test("every string is used", () => {
  const sources = ["src/index.html", "src/legal.html", "src/404.html", "src/cli.html", "scripts/build.mjs", "src/demo.js", ...readdirSync("src/parts").map((f) => `src/parts/${f}`)].map(read).join("\n");
  for (const key of Object.keys(strings.en)) {
    const used = sources.includes(`{{${key}}}`) || sources.includes(`"${key}"`) || ["title", "description"].includes(key) || key.startsWith("legal.")
      || key.startsWith("demo.kicker")
      || (key.startsWith("demo.") && key.endsWith("1") && sources.includes(`"${key.slice(0, -1)}"`));
    assert.ok(used, `${key} isn't used`);
  }
});

for (const { page, path, language } of pages) {
  test(`${path}: language, addresses and links`, () => {
    const html = read(fileOf(path));
    assert.match(html, new RegExp(`<html lang="${language.code}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}${path}">`));
    for (const l of LANGUAGES) assert.ok(html.includes(`hreflang="${l.code}" href="${ORIGIN}${l.path}${page}"`), l.code);
    assert.ok(html.includes(`hreflang="x-default" href="${ORIGIN}/${page}"`));
    assert.doesNotMatch(html, /\{\{|undefined|\[object/);

    for (const [, address] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (address.startsWith("mailto:")) {
        assert.equal(address, "mailto:quare.software@gmail.com");
        continue;
      }
      if (address.startsWith("https://")) {
        assert.match(address, /^https:\/\/(mobclean\.app\/|github\.com\/PierreVieira\/mobclean(\/|$))/);
        continue;
      }
      const [file, anchor] = address.split("#");
      const target = file || path;
      const found = [join("dist", target), fileOf(target)].find((f) => existsSync(f) && /\.\w+$/.test(f));
      assert.ok(found, `${address} leads nowhere`);
      if (anchor) assert.ok(read(found).includes(`id="${anchor}"`), `${address} has no such anchor`);
    }
  });
}

test("a shared link has its image, and the sitemap every page", () => {
  const sitemap = read("dist/sitemap.xml");
  for (const { path, language } of pages) {
    assert.ok(read(fileOf(path)).includes(`content="${ORIGIN}/social/${language.code}.png"`), path);
    assert.ok(sitemap.includes(`<loc>${ORIGIN}${path}</loc>`), path);
  }
  for (const { code } of LANGUAGES) {
    const png = readFileSync(`dist/social/${code}.png`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], code);
  }
});

test("llms.txt has its shape, and its links lead somewhere", () => {
  const text = read("dist/llms.txt");
  assert.match(text, /^# mobclean\n\n> .+\n/);
  for (const section of text.split(/^## .+$/m).slice(1)) {
    for (const line of section.trim().split("\n")) assert.match(line, /^- \[[^\]]+\]\(https:\/\/[^)]+\)(: .+)?$/);
  }
  for (const [, path] of text.matchAll(/\(https:\/\/mobclean\.app\/([^)]+)\)/g)) assert.ok(existsSync(`dist/${path}`), path);
});

test("the Markdown pages say all the pages do, and link to Markdown", () => {
  const flat = (text) => text.replace(/[*`]|\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ");
  // Only buttons, badges and what another device shows stay out.
  const left = ["soon.badge", "hero.phone", "hero.justCli"];
  for (const { code, path } of LANGUAGES) {
    for (const [template, file] of [["src/index.html", "index.md"], ["src/cli.html", "cli.md"]]) {
      const text = read(join("dist", path, file));
      const shown = read(template)
        .replace(/<section class="story"[\s\S]*?<\/section>|<nav class="toc"[\s\S]*?<\/nav>/g, "")
        .replace(RELEASED ? /\{\{#soon\}\}[\s\S]*?\{\{\/soon\}\}/g : /\{\{#released\}\}[\s\S]*?\{\{\/released\}\}/g, "")
        .replace(/<[^>]+>/g, " ");
      const keys = [...shown.matchAll(/\{\{([\w.-]+)\}\}/g)].map(([, key]) => key).filter((key) => !left.includes(key));
      assert.ok(keys.length > 20, template);
      for (const key of keys) assert.ok(flat(text).includes(flat(strings[code][key])), `${code} ${file} ${key}`);
      assert.doesNotMatch(text, /undefined|\{\{|<\/?[a-z][^>]*>|&\w+;/);
      for (const [, to] of text.matchAll(/\]\(https:\/\/mobclean\.app\/([^)]*)\)/g)) assert.ok(to.endsWith(".md") && existsSync(`dist/${to}`), to);
    }
    assert.match(read(join("dist", path, "index.md")), /```bash\nmobclean history\n# .+\nmobclean restore ID\n# .+\n```/);
  }
});

test("llms.txt offers commands only once they work, the same ones as /cli", () => {
  const commands = [...read("dist/llms.txt").matchAll(/`((?:mobclean|brew) [^`]+)`/g)].map(([, command]) => command);
  assert.equal(commands.length > 0, RELEASED);
  for (const command of commands) assert.ok(read("dist/cli.md").includes(command) || read("dist/index.md").includes(command), command);
});

test("every event is in docs/analytics.md", () => {
  const sources = ["src/index.html", "src/site.js", "src/demo.js", "src/analytics.js", ...readdirSync("src/parts").map((f) => `src/parts/${f}`)].map(read).join("\n");
  const events = new Set([...sources.matchAll(/data-track="([a-z_]+)|track\("([a-z_]+)"/g)].map((m) => m[1] ?? m[2]));
  assert.ok(events.size > 5);
  const docs = read("docs/analytics.md");
  for (const event of events) assert.ok(docs.includes(`| \`${event}\` |`), event);
});

test("a legal text takes only what docs/legal.md lists", () => {
  const front = "---\ntitle: T\nupdated: 2026-01-02\n---\n\n";
  const parse = (body) => legal(front + body, { file: "t.md", home: "/es/", escape: (t) => t });
  assert.equal(parse("[a](/terms#you) and `b`").body, '<p><a href="/es/terms#you">a</a> and <code>b</code></p>');
  for (const bad of ["### Small", "| a | b |", "1. one", "a\nb", "[a](javascript:x)", "*a*", "> quote", "<b>a</b>"]) {
    assert.throws(() => parse(bad), /t\.md/, bad);
  }
});
