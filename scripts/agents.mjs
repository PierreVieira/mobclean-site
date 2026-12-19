// What an AI agent reads instead of the pages: /llms.txt (https://llmstxt.org), and the landing and /cli as Markdown in
// each language. The words are the pages' own strings.
const list = (lines) => lines.join("\n");
const join = (blocks) => `${blocks.filter(Boolean).join("\n\n")}\n`;

const INSTALL = (cask) => `\`\`\`bash\nbrew install --cask pierrevieira/tap/${cask}\n\`\`\``;
// The rows of "What it looks at".
const CLEANED = ["worktrees", "devices", "xcode", "gradle", "studio"];
const numbered = (strings, prefix) => Array.from({ length: 9 }, (_, i) => `${prefix}.${i + 1}`).filter((key) => `${key}q` in strings || `${key}t` in strings);

/** The landing. */
export function landingMarkdown(s, released) {
  const install = (name) => [`### ${s[`install.${name}`]}`, s[`install.${name}Body`], list([1, 2].map((n) => `- ${s[`install.${name}Has${n}`]}`).concat(`- ${s[`install.${name}Needs`]}`))];
  return join([
    "# mobclean",
    `> ${s.description}`,
    s["hero.body"],
    s["hero.needs"],
    `## ${s["install.title"]}`,
    s["install.body"],
    !released && s["soon.install"],
    ...install("app"),
    released && INSTALL("mobclean"),
    ...install("cli"),
    released && INSTALL("mobclean-cli"),
    s["install.both"],
    `## ${s["decide.title"]}`,
    s["decide.body"],
    list(numbered(s, "decide").map((key, i) => `${i + 1}. **${s[`${key}q`]}** ${s[`${key}a`]}`)),
    `## ${s["cleans.title"]}`,
    s["cleans.body"],
    list([
      `| ${s["cleans.what"]} | ${s["cleans.remove"]} | ${s["cleans.review"]} |`,
      "| --- | --- | --- |",
      ...CLEANED.map((what) => `| ${s[`cleans.${what}`]} | ${s[`cleans.${what}Remove`]} | ${s[`cleans.${what}Review`]} |`),
    ]),
    `## ${s["safe.title"]}`,
    s["safe.body"],
    list(numbered(s, "safe").map((key) => `- **${s[`${key}t`]}**: ${s[`${key}b`]}`)),
    `## ${s["data.title"]}`,
    s["data.body"],
    `${s["data.online"]}:`,
    list(["prs", "git", "updates"].map((what) => `- **${s[`data.${what}`]}**: ${s[`data.${what}Body`]}`)),
    `## ${s["faq.title"]}`,
    ...numbered(s, "faq").flatMap((key) => [`### ${s[`${key}q`]}`, s[`${key}a`]]),
  ]);
}

const UNESCAPES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"' };
const inline = (html) => html
  .replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, "[$2]($1)")
  .replace(/<code>([\s\S]*?)<\/code>/g, "`$1`")
  .replace(/<b[^>]*>([\s\S]*?)<\/b>/g, "**$1**")
  .replace(/<[^>]+>/g, "")
  .replace(/&(?:amp|lt|gt|quot);/g, (entity) => UNESCAPES[entity])
  .trim();

/** The command's page, from its HTML, which is where its commands and flags are written. */
export function cliMarkdown(html) {
  const main = html.slice(html.indexOf("<h1>"), html.indexOf("</main>"));
  const blocks = [];
  for (const [, tag, text, term, meaning, command] of main.matchAll(/<(h[123]|p)(?: [^>]*)?>([\s\S]*?)<\/\1>|<dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>|<span data-command>([\s\S]*?)<\/span>/g)) {
    if (command) blocks.push(`\`\`\`bash\n${command}\n\`\`\``);
    else if (term) blocks.push(`- ${inline(term)}: ${inline(meaning)}`);
    else blocks.push((tag === "p" ? "" : `${"#".repeat(Number(tag[1]))} `) + inline(text));
  }
  // A list's items stay together.
  return `${blocks.join("\n\n").replace(/(^- .*)\n\n(?=- )/gm, "$1\n")}\n`;
}

export function llmsTxt(s, { origin, repo, languages, released }) {
  const others = languages.filter((l) => l.code !== "en");
  return join([
    "# mobclean",
    `> ${s.description}`,
    s["hero.body"],
    s["hero.needs"],
    released ? "Install one of the two: the app, which brings the command, with `brew install --cask pierrevieira/tap/mobclean`, or just the command, with `brew install --cask pierrevieira/tap/mobclean-cli`." : s["soon.install"],
    "To use it from an agent: `mobclean scan --json` only reads, and lists each item with its ID, size, verdict and reason. `mobclean clean --id ID --yes --json` removes exactly one item, so show the person the scan first.",
    "## Docs",
    list([
      `- [The command line](${origin}/cli.md): ${s["cli.meta"]}`,
      `- [About mobclean](${origin}/index.md): how it decides what can go, what it looks at, how to bring things back, privacy and questions`,
      `- [Agent skill](${repo}/blob/main/skills/mobclean/SKILL.md): teaches an agent to use mobclean`,
      `- [JSON contract](${repo}/blob/main/docs/cli-json.md): every field of the --json output`,
    ]),
    "## Optional",
    list([
      `- [Source code](${repo}): MIT license`,
      `- [Privacy policy](${origin}/legal/privacy.en.md)`,
      `- [Terms of use](${origin}/legal/terms.en.md)`,
      ...others.flatMap((l) => [`- [About mobclean, ${l.name}](${origin}${l.path}index.md)`, `- [The command line, ${l.name}](${origin}${l.path}cli.md)`]),
    ]),
  ]);
}
