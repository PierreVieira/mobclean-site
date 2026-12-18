// Reads the Markdown of the privacy policy and the terms (static/legal) and writes it as HTML. The site, the app and
// the command all read those files, so anything docs/legal.md doesn't list stops the build.
export function legal(source, { file, home, escape }) {
  const fail = (what) => { throw new Error(`${file}: ${what} (see docs/legal.md)`); };
  const front = source.match(/^---\ntitle: (.+)\nupdated: (\d{4}-\d{2}-\d{2})\n---\n\n/);
  if (!front) fail("the front matter needs a title and an updated date");

  const inline = (text) => {
    const html = escape(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, address) => {
        if (/^\/(privacy|terms)(#[a-z]+)?$/.test(address)) return `<a href="${home}${address.slice(1)}">${label}</a>`;
        if (/^(https:\/\/|mailto:)/.test(address)) return `<a href="${address}">${label}</a>`;
        return fail(`the address ${address} isn't allowed`);
      });
    if (/[`*[\]]/.test(html.replace(/<[^>]+>/g, ""))) fail(`can't read "${text}"`);
    return html;
  };
  const list = (lines) => `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
  const isList = (lines) => lines.every((l) => l.startsWith("- "));

  const shape = [];
  const body = source.slice(front[0].length).trim().split(/\n\n+/).map((block) => {
    const lines = block.split("\n");
    const section = block.match(/^## (.+) \{#([a-z]+)\}$/);
    if (section) {
      shape.push(`#${section[2]}`);
      return `<h2 id="${section[2]}">${inline(section[1])}</h2>`;
    }
    if (isList(lines)) {
      shape.push(`list ${lines.length}`);
      return list(lines);
    }
    if (block.startsWith("> ")) {
      const inner = lines.map((l) => l.replace(/^> ?/, ""));
      const title = inner[0].match(/^\*\*(.+)\*\*$/);
      const rest = inner.slice(2);
      if (!title || inner[1] !== "" || !rest.length || (rest.length > 1 && !isList(rest))) fail("a callout is a **title**, an empty line, then a paragraph or a list");
      shape.push(`callout ${rest.length}`);
      return `<div class="callout"><p>${inline(title[1])}</p>${isList(rest) ? list(rest) : `<p>${inline(rest[0])}</p>`}</div>`;
    }
    if (lines.length > 1 || /^(#|>|\||\d+\.|\s|<|!)/.test(block)) fail(`can't read "${lines[0]}"`);
    shape.push("paragraph");
    return `<p>${inline(block)}</p>`;
  });
  return { title: front[1], updated: front[2], body: body.join("\n"), shape: [front[2], ...shape].join("\n") };
}
