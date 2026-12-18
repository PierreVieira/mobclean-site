// The page's behavior: the language and theme pickers, the copy and share buttons, and the scroll story.

// Storage may be blocked: the choice then lasts for this page.
const store = (key, value) => {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* blocked */ }
};
const stored = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

// "System" forgets the choice and opens the English address, which boot.js takes to the browser's language.
document.querySelectorAll("[data-lang]").forEach((link) => {
  const { lang } = link.dataset;
  const current = document.documentElement.lang;
  const system = !stored("lang") && mobcleanLanguage(null) === current;
  if (lang === "system" ? system : !system && lang === current) link.setAttribute("aria-current", "true");
  else link.removeAttribute("aria-current");
  link.addEventListener("click", () => {
    store("lang", lang === "system" ? null : lang);
    window.track("language_change", { language: lang });
  });
});

document.querySelectorAll("[data-theme-set]").forEach((button, _, buttons) => {
  const show = () => buttons.forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.themeSet === document.documentElement.dataset.theme);
  });
  show();
  button.addEventListener("click", () => {
    const theme = button.dataset.themeSet;
    store("theme", theme === "system" ? null : theme);
    mobcleanTheme(theme);
    window.track("theme_change", { theme });
    show();
    closeMenu(button.closest("[data-menu]"));
  });
});

function closeMenu(menu) {
  if (!menu?.open) return;
  const focused = menu.contains(document.activeElement);
  menu.open = false;
  if (focused) menu.querySelector("summary").focus();
}
const menus = document.querySelectorAll("[data-menu]");
addEventListener("click", (event) => menus.forEach((menu) => { if (!menu.contains(event.target)) menu.open = false; }));
addEventListener("keydown", (event) => { if (event.key === "Escape") menus.forEach(closeMenu); });

document.querySelectorAll("[data-copy]").forEach((button) => {
  const label = button.querySelector("span");
  const text = label.textContent;
  let timer;
  button.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(button.dataset.copy); } catch {
      // No clipboard: leave the command selected, ready for a Command-C.
      const command = button.parentElement.querySelector("[data-command]");
      if (command) getSelection().selectAllChildren(command);
      return;
    }
    button.style.minWidth = `${button.offsetWidth}px`;
    button.classList.add("copied");
    label.textContent = button.dataset.done;
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = text; button.classList.remove("copied"); }, 2000);
  });
});

document.querySelectorAll("[data-share]").forEach((button) => {
  if (!navigator.share) button.hidden = true;
  button.addEventListener("click", () => {
    navigator.share({ title: document.title, url: "https://mobclean.app/" }).catch(() => { /* the visitor closed the sheet */ });
  });
});

// The header gets its line once the page moves, and its download once the hero's is out of sight.
const bar = document.querySelector("[data-top]");
const heroButtons = document.querySelector(".hero .cta");
const header = () => {
  bar.toggleAttribute("data-scrolled", scrollY > 8);
  bar.toggleAttribute("data-past", !heroButtons || heroButtons.getBoundingClientRect().bottom < bar.offsetHeight);
};
addEventListener("scroll", header, { passive: true });
addEventListener("resize", header);
header();

// Outside macOS a download opens a notice instead, which offers the link to send to a Mac.
const notice = document.querySelector("[data-notice]");
if (notice && document.documentElement.dataset.device !== "mac") {
  document.querySelectorAll("[data-mac-only]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      notice.querySelector("[data-anyway]").href = link.href;
      notice.showModal();
      window.track("notice_view");
    });
  });
  // The backdrop is the dialog's own, outside its box.
  notice.addEventListener("click", (event) => {
    const box = notice.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (event.target === notice && !inside) notice.close();
  });
}

const clamp = (x) => Math.min(1, Math.max(0, x));
const span = (p, from, to) => clamp((p - from) / (to - from));
const smooth = (x) => x * x * (3 - 2 * x);

// The terminal and the app are two real layouts, one over the other. A soap bubble grows out of the cursor and shows
// the app inside it, while what both have in common (data-t) flies from its place in the terminal to its place in the
// app: both copies travel together, so the bubble's edge passes over text that is in the same place on either side.
function story(section) {
  const find = (selector) => section.querySelector(selector);
  const all = (selector) => [...section.querySelectorAll(selector)];
  const win = find("[data-window]");
  const term = find('[data-layer="term"]');
  const app = find('[data-layer="app"]');
  const rim = find("[data-rim]");
  const cursor = find("[data-cursor]");
  const detail = find("[data-detail]");
  const captions = { term: find('[data-cap="term"]'), app: find('[data-cap="app"]') };
  const pairs = all('[data-layer="term"] [data-t]').map((from, order) => ({
    from, to: app.querySelector(`[data-t="${from.dataset.t}"]`), order, x: 0, y: 0,
    // v, s, n or r: the verdict, size, name or reason of a row.
    kind: /^r\d/.test(from.dataset.t) ? from.dataset.t.at(-1) : "",
  }));
  let origin = { x: 0, y: 0 };
  let reach = 0;
  let distance = 1;

  function measure() {
    pairs.forEach(({ from, to }) => { from.style.transform = to.style.transform = ""; });
    const box = win.getBoundingClientRect();
    const tip = cursor.getBoundingClientRect();
    origin = { x: tip.left - box.left + tip.width / 2, y: Math.min(tip.top - box.top + tip.height / 2, box.height - 12) };
    reach = Math.hypot(Math.max(origin.x, box.width - origin.x), Math.max(origin.y, box.height - origin.y)) + 24;
    distance = section.offsetHeight - innerHeight;
    pairs.forEach((pair) => {
      const a = pair.from.getBoundingClientRect();
      const b = pair.to.getBoundingClientRect();
      // Hidden on narrow screens: nothing to fly to.
      pair.skip = !a.width || !b.width;
      pair.x = "end" in pair.to.dataset ? b.right - a.right : b.left - a.left;
      pair.y = b.top + b.height / 2 - a.top - a.height / 2;
    });
  }

  function draw() {
    const p = clamp(-section.getBoundingClientRect().top / distance);
    const radius = smooth(span(p, .06, .6)) * reach;
    const at = `${origin.x}px ${origin.y}px`;
    app.style.clipPath = p >= .6 ? "none" : `circle(${radius}px at ${at})`;
    rim.style.opacity = span(p, .06, .08) * (1 - span(p, .55, .6));
    rim.style.background = `conic-gradient(from 20deg at ${at}, #8be9ff, #f4c6ff 14%, #ffe6b8 26%, #9af0dc 40%, #8be9ff 60%, #f4c6ff 80%, #8be9ff)`;
    rim.style.maskImage = `radial-gradient(circle at ${at}, transparent ${radius * .86 - 10}px, rgb(0 0 0 / .16) ${radius - 9}px, rgb(0 0 0 / .95) ${radius - 2}px, transparent ${radius + 1}px)`;
    pairs.forEach(({ from, to, kind, order, x, y, skip }) => {
      if (skip) return;
      // The last rows leave first, so each one moves into room already made for it.
      // The other headings wait for the rows to be out of their way to the sidebar.
      const start = kind || order === 0 ? .2 + (1 - order / pairs.length) * .14 : .37;
      const t = span(p, start, start + .3);
      // A reason drops under its name before it slides left; a size crosses the row unseen.
      // On a phone it is already there, and goes along with its name.
      const drops = kind === "r" && Math.abs(x) > 80;
      const across = drops ? smooth(span(t, .3, 1)) : smooth(t);
      const down = drops ? smooth(span(t, 0, .7)) : smooth(t);
      from.style.transform = `translate(${x * across}px, ${y * down}px)`;
      to.style.transform = `translate(${x * (across - 1)}px, ${y * (down - 1)}px)`;
      if (kind === "s") from.style.opacity = to.style.opacity = Math.max(1 - span(t, 0, .22), span(t, .8, 1));
    });
    // The demo works once the app is all there. Scrolling back to the terminal starts it over.
    if (app.inert !== p < .62) {
      app.inert = p < .62;
      if (app.inert) app.dispatchEvent(new Event("demo-reset"));
    }
    app.style.setProperty("--built", span(p, .48, .62));
    const shown = smooth(span(p, .66, .78));
    detail.style.opacity = shown;
    detail.style.transform = `translateX(${(1 - shown) * 28}px)`;
    captions.term.style.opacity = 1 - span(p, .3, .36);
    captions.app.style.opacity = span(p, .36, .42);
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  }
  const remeasure = () => { measure(); draw(); };
  addEventListener("scroll", schedule, { passive: true });
  new ResizeObserver(remeasure).observe(win);
  document.fonts.ready.then(remeasure);
  remeasure();
  type(term);
}

// The command types itself, then the report prints line by line. Scrolling on skips to the end.
function type(term) {
  const typed = term.querySelector("[data-type]");
  const command = typed.textContent;
  const lines = [...term.querySelectorAll(".line")];
  let timer;
  const finish = () => {
    clearTimeout(timer);
    removeEventListener("scroll", finish);
    typed.textContent = command;
    term.classList.remove("typing");
    term.classList.add("ready");
  };
  if (scrollY > 0) return finish();
  addEventListener("scroll", finish, { passive: true });
  term.classList.add("typing");
  typed.textContent = "\u00a0";
  lines[0].classList.add("shown");
  let letters = 0;
  let shown = 1;
  const step = () => {
    if (letters < command.length) {
      typed.textContent = command.slice(0, ++letters);
      timer = setTimeout(step, letters === command.length ? 380 : 48);
    } else if (shown < lines.length) {
      lines[shown++].classList.add("shown");
      timer = setTimeout(step, 62);
    } else finish();
  };
  timer = setTimeout(step, 350);
}

const section = document.querySelector("[data-story]");
if (section && document.documentElement.dataset.motion === "on") story(section);
else if (section) section.querySelector('[data-layer="app"]').inert = false;
