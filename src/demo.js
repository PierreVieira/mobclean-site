// The demo: the app's window from the story, working on example items. Nothing leaves the page.
const demo = document.querySelector("[data-demo]");
if (demo) startDemo(demo);

function startDemo(app) {
  const $ = (selector, root = app) => root.querySelector(selector);
  const $$ = (selector, root = app) => [...root.querySelectorAll(selector)];
  const strings = JSON.parse($("[data-strings]").textContent);
  const number = new Intl.NumberFormat(document.documentElement.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const size = (gb) => strings["app.gb"].replace("{n}", number.format(gb));
  // text("demo.ask", { n: 1 }) reads "demo.ask1", the form for one.
  const text = (key, values = {}) => Object.entries(values).reduce((t, [name, value]) => t.replace(`{${name}}`, value),
    (values.n === 1 && strings[`${key}1`]) || strings[key]);
  const total = (rows) => rows.reduce((sum, row) => sum + Number(row.dataset.gb), 0);

  const lists = Object.fromEntries($$("[data-list]").map((list) => [list.dataset.list, list]));
  const openers = $$("[data-list-open]");
  const names = Object.fromEntries(openers.map((o) => [o.dataset.listOpen, [...o.childNodes].filter((n) => n.nodeName !== "SPAN").map((n) => n.textContent).join("").trim()]));
  const clean = $("[data-clean]");
  const sheet = $("[data-sheet]");
  const detail = $("[data-detail]");
  const start = new Map($$("[data-row]").map((row) => [row, { home: row.parentElement, checked: $(".check", row)?.checked, selected: row.classList.contains("sel") }]));
  let current = "worktrees";
  let busy = false;
  let run = 0;
  let afterSheet = null;

  const rowsOf = (name) => (lists[name] ? $$("[data-row]", lists[name]) : []);
  const ticked = () => (current === "history" ? [] : rowsOf(current).filter((row) => $(".check", row)?.checked));

  function select(row) {
    $$(".sel").forEach((other) => other.classList.remove("sel"));
    detail.hidden = !row;
    if (!row) return;
    row.classList.add("sel");
    const kind = current === "history" ? "Gone" : { rm: "Remove", rv: "Review", kp: "Keep" }[["rm", "rv", "kp"].find((c) => row.classList.contains(c))];
    $("[data-kicker]").textContent = text(`demo.kicker${kind}`, { size: size(row.dataset.gb) });
    $("[data-name]").textContent = $("strong", row).textContent;
    $("[data-why-text]").textContent = row.dataset.why;
    $("[data-branch-row]").hidden = !row.dataset.branch;
    $("[data-branch-text]").textContent = row.dataset.branch ?? "";
  }

  function render() {
    for (const opener of openers) {
      const name = opener.dataset.listOpen;
      const on = name === current;
      opener.classList.toggle("on", on);
      if (on) opener.setAttribute("aria-current", "true"); else opener.removeAttribute("aria-current");
      $("[data-count]", opener).textContent = rowsOf(name).length;
    }
    for (const [name, list] of Object.entries(lists)) list.hidden = name !== current || !rowsOf(name).length;
    const rows = rowsOf(current);
    const kind = (name) => size(total(rows.filter((row) => row.classList.contains(name))));
    $("[data-title]").textContent = names[current];
    $("[data-sub]").textContent = current === "history" ? text("demo.history")
      : rows.length ? text("demo.sub", { n: rows.length, safe: kind("rm"), review: kind("rv") }) : text("demo.empty");
    $("[data-empty]").hidden = rows.length > 0;
    $("[data-empty]").textContent = text(current === "history" ? "demo.emptyHistory" : "demo.empty");
    const picked = ticked();
    clean.disabled = !picked.length || busy;
    clean.hidden = current === "history";
    clean.textContent = picked.length ? text("demo.clean", { n: picked.length, size: size(total(picked)) }) : text("demo.none");
    $("[data-reset]").hidden = !rowsOf("history").length;
  }

  function open(name) {
    current = name;
    select(rowsOf(name)[0]);
    render();
  }

  function showSheet({ title, body, rows = [], warn = false, ok, cancel, then }) {
    $("[data-sheet-title]").textContent = title;
    $("[data-sheet-text]").textContent = body;
    $("[data-sheet-list]").replaceChildren(...rows.map((row) => {
      const line = document.createElement("li");
      const gb = document.createElement("span");
      gb.textContent = size(row.dataset.gb);
      line.append($("strong", row).textContent, gb);
      return line;
    }));
    $("[data-sheet-list]").hidden = !rows.length;
    $("[data-sheet-warn]").hidden = !warn;
    $("[data-sheet-warn]").textContent = text("demo.warn");
    $("[data-sheet-ok]").textContent = ok;
    $("[data-sheet-cancel]").textContent = cancel ?? "";
    $("[data-sheet-cancel]").hidden = !cancel;
    afterSheet = then;
    sheet.hidden = false;
    $("[data-side]").inert = $(".body").inert = true;
    $("[data-sheet-ok]").focus({ preventScroll: true });
  }

  function closeSheet() {
    sheet.hidden = true;
    $("[data-side]").inert = $(".body").inert = false;
    (clean.disabled || clean.hidden ? openers.find((o) => o.dataset.listOpen === current) : clean).focus({ preventScroll: true });
  }

  async function remove(rows) {
    const mine = ++run;
    window.track("demo_clean", { items: rows.length });
    const animate = document.documentElement.dataset.motion === "on";
    busy = true;
    render();
    for (const row of rows) {
      if (animate) {
        row.classList.add("pop");
        await new Promise((done) => { setTimeout(done, 320); });
        // Started over meanwhile.
        if (mine !== run) return;
        row.classList.remove("pop");
      }
      $(".check", row).hidden = true;
      lists.history.append(row);
      render();
    }
    busy = false;
    select(rowsOf(current)[0]);
    render();
    showSheet({
      title: text("demo.done", { n: rows.length }),
      body: text("demo.freed", { size: size(total(rows)) }),
      ok: text("demo.close"),
    });
  }

  function reset() {
    run++;
    busy = false;
    for (const [row, { home, checked, selected }] of start) {
      home.append(row);
      row.classList.remove("pop");
      const check = $(".check", row);
      if (check) Object.assign(check, { checked, hidden: false });
      if (selected) { current = "worktrees"; select(row); }
    }
    sheet.hidden = true;
    $("[data-side]").inert = $(".body").inert = false;
    render();
  }

  openers.forEach((opener) => opener.addEventListener("click", () => { if (!busy) open(opener.dataset.listOpen); }));
  for (const row of start.keys()) {
    const check = $(".check", row);
    check?.addEventListener("change", render);
    $(".txt", row).addEventListener("click", () => {
      select(row);
      // With no room for the details, the name ticks its box.
      if (check && !check.hidden && !busy && !detail.offsetParent) { check.checked = !check.checked; render(); }
    });
  }
  clean.addEventListener("click", () => {
    const rows = ticked();
    showSheet({
      title: text("demo.ask", { n: rows.length }),
      body: text("demo.frees", { size: size(total(rows)) }),
      rows,
      warn: rows.some((row) => row.classList.contains("rv")),
      ok: text("demo.ok", { n: rows.length }),
      cancel: text("demo.cancel"),
      then: () => remove(rows),
    });
  });
  $("[data-sheet-cancel]").addEventListener("click", closeSheet);
  $("[data-sheet-ok]").addEventListener("click", () => { const then = afterSheet; closeSheet(); then?.(); });
  sheet.addEventListener("keydown", (event) => { if (event.key === "Escape") closeSheet(); });
  $("[data-reset]").addEventListener("click", () => { reset(); clean.focus({ preventScroll: true }); });
  app.addEventListener("demo-reset", reset);
  render();
}
