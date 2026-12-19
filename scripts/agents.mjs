// What an AI agent reads instead of the pages: the landing and /cli as Markdown in each language, made from their HTML so
// that they say the same, and /llms.txt (https://llmstxt.org), made from the pages' strings.

const UNESCAPES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"' };
const fence = (code) => `\`\`\`bash\n${code}\n\`\`\``;

/** The <main> of a page as Markdown. `link` turns the address of a link into the one it has here, or null for none. */
export function markdown(html, link) {
  const inline = (text) => text
    .replace(/<a (?:[^>]*? )?href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, href, label) => (link(href) ? `[${label.trim()}](${link(href)})` : label))
    .replace(/<code>([\s\S]*?)<\/code>/g, "`$1`")
    .replace(/<(b|strong)(?: [^>]*)?>([\s\S]*?)<\/\1>/g, "**$2**")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:amp|lt|gt|quot);/g, (entity) => UNESCAPES[entity])
    .replace(/\s+/g, " ")
    .trim();

  const start = html.indexOf("<h1>");
  const end = html.indexOf("</main>");
  if (start < 0 || end < start) throw new Error("A page has no <h1> inside its <main>");
  const main = html.slice(start, end)
    // Not for reading: the demo, the pictures, and what only another device or a button shows.
    .replace(/<section class="story"[\s\S]*?<\/section>/g, "")
    .replace(/<svg[\s\S]*?<\/svg>|<button[\s\S]*?<\/button>|<p class="note on-other">[\s\S]*?<\/p>/g, "");

  const row = (cells) => `| ${cells.join(" | ")} |`;
  const blocks = [];
  const elements = /<(h[1-3]|p|summary|ol|ul|table)(?: [^>]*)?>([\s\S]*?)<\/\1>|<dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>|<div class="snippet"[^>]*>([\s\S]*?)<\/div>|<span data-command>([\s\S]*?)<\/span>|(<a class="button[\s\S]*?<\/a>)/g;
  for (const [, tag, text, term, meaning, snippet, command, button] of main.matchAll(elements)) {
    if (command) blocks.push(fence(inline(command)));
    else if (snippet) blocks.push(fence([...snippet.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(([, line]) => inline(line).replace(/^\$ /, "")).join("\n")));
    else if (button) blocks.push(`- ${inline(button)}`);
    else if (term) blocks.push(`- ${inline(term).replace(/:$/, "")}: ${inline(meaning)}`);
    else if (tag === "ol" || tag === "ul") {
      blocks.push([...text.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item], i) => `${tag === "ol" ? `${i + 1}.` : "-"} ${inline(item)}`).join("\n"));
    } else if (tag === "table") {
      const [head, ...rows] = [...text.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, cells]) => [...cells.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) => inline(cell)));
      blocks.push([row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n"));
    } else if (tag === "p") blocks.push(inline(text));
    else blocks.push(`${tag === "summary" ? "###" : "#".repeat(Number(tag[1]))} ${inline(text)}`);
  }
  // A list's items stay together.
  return `${blocks.join("\n\n").replace(/(^- .*)\n\n(?=- )/gm, "$1\n")}\n`;
}

/** `s` are the English strings, `install` the command that installs each of the two casks. */
export function llmsTxt(s, { origin, repo, languages, released, install }) {
  // As in the pages, a string that doesn't exist stops the build.
  const t = (key) => {
    if (!(key in s)) throw new Error(`strings/en.json has no "${key}"`);
    return s[key];
  };
  const list = (lines) => lines.join("\n");
  const others = languages.filter((l) => l.code !== "en");
  // Until the release, no command is offered: none works yet.
  const usage = released
    ? [
      t("install.body"),
      list([`- ${t("install.app")}: \`${install.app}\``, `- ${t("install.cli")}: \`${install.cli}\``]),
      t("cli.scriptsBody"),
      list([
        `- \`mobclean scan --json\`: ${t("cli.jScan")} ${t("safe.1t")}.`,
        `- \`mobclean clean --id ID --yes --json\`: ${t("cli.jClean")}`,
        `- \`--yes\`: ${t("cli.fYes")}`,
      ]),
    ]
    : [t("soon.install")];
  return `${[
    "# mobclean",
    `> ${t("description")}`,
    t("hero.body"),
    t("hero.needs"),
    ...usage,
    "## Docs",
    list([
      `- [${t("cli.title")}](${origin}/cli.md): ${t("cli.meta")}`,
      `- [About mobclean](${origin}/index.md): how it decides what can go, what it looks at, how to bring things back, privacy and questions`,
      `- [Agent skill](${repo}/blob/main/skills/mobclean/SKILL.md): teaches an agent to use mobclean`,
      `- [JSON contract](${repo}/blob/main/docs/cli-json.md): every field of the --json output`,
    ]),
    "## Optional",
    list([
      `- [Source code](${repo}): ${t("foot.license")}`,
      `- [${t("foot.privacy")}](${origin}/legal/privacy.en.md)`,
      `- [${t("foot.terms")}](${origin}/legal/terms.en.md)`,
      ...others.flatMap((l) => [`- [About mobclean, ${l.name}](${origin}${l.path}index.md)`, `- [${t("cli.title")}, ${l.name}](${origin}${l.path}cli.md)`]),
    ]),
  ].join("\n\n")}\n`;
}
