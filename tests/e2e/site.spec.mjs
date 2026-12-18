import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";

// Whether the pages being served offer installs yet: read from the build itself, which may have been made either way.
const RELEASED = existsSync("dist/index.html") && !readFileSync("dist/index.html", "utf8").includes('class="badge"');

// The browsers here run on any system: the page decides by navigator.platform.
const platform = (page, name, touch = 0) => page.addInitScript(([name, touch]) => {
  Object.defineProperty(navigator, "platform", { get: () => name });
  Object.defineProperty(navigator, "maxTouchPoints", { get: () => touch });
}, [name, touch]);

test.describe("language", () => {
  test("a first visit opens in the browser's language, on any page", async ({ browser }) => {
    const context = await browser.newContext({ locale: "pt-BR" });
    const page = await context.newPage();
    await page.goto("/privacy#site");
    await expect(page).toHaveURL(/\/pt-br\/privacy#site$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await context.close();
  });

  test("the language picked is kept, until System is picked", async ({ page }) => {
    await page.goto("/");
    await page.locator(".top .menu").first().locator("summary").click();
    await page.locator(".top [data-lang=es]").click();
    await expect(page).toHaveURL(/\/es\/$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/es\/$/);
    await page.locator(".top .menu").first().locator("summary").click();
    await page.locator(".top [data-lang=system]").click();
    await expect(page).toHaveURL(/8787\/$/);
    await expect(page.locator(".top [data-lang=system]")).toHaveAttribute("aria-current", "true");
  });
});

test("an unknown address answers 404, in the language it is under", async ({ page }) => {
  for (const [path, title] of [["/nope", "Page not found"], ["/pt-br/nope", "Página não encontrada"], ["/es/a/b", "Página no encontrada"]]) {
    expect((await page.goto(path)).status(), path).toBe(404);
    await expect(page.locator("h1")).toHaveText(title);
  }
});

// Google's tag is stubbed, so this checks what the site asks of it, not what the tag then does.
test("on mobclean.app, the tag is set up with consent denied", async ({ page, context, baseURL }) => {
  // Nothing may reach Google from a test. The routes added later win over this one.
  await context.route("**", (route) => route.abort());
  await context.route("https://mobclean.app/**", async (route) => {
    const { pathname, search } = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({ url: new URL(pathname + search, baseURL).href }) });
  });
  const tags = [];
  await context.route("https://www.googletagmanager.com/**", (route) => {
    tags.push(route.request().url());
    return route.fulfill({ contentType: "text/javascript", body: "" });
  });
  await page.goto("https://mobclean.app/");
  await expect.poll(() => tags.length).toBe(1);
  await page.locator(".foot [data-theme-set=dark]").click();
  const sent = await page.evaluate(() => window.dataLayer.map((entry) => JSON.parse(JSON.stringify([...entry]))));
  expect(sent[0]).toEqual(["consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" }]);
  expect(sent).toContainEqual(["config", "G-5Q7NJ3X4MS", { allow_google_signals: false, allow_ad_personalization_signals: false }]);
  expect(tags[0]).toBe("https://www.googletagmanager.com/gtag/js?id=G-5Q7NJ3X4MS");
  expect(sent.at(-1)).toEqual(["event", "theme_change", { theme: "dark" }]);
});

test("away from mobclean.app, nothing but the site itself is asked for", async ({ page }) => {
  const outside = [];
  page.on("request", (request) => { if (!request.url().startsWith("http://localhost:8787/")) outside.push(request.url()); });
  await page.goto("/", { waitUntil: "networkidle" });
  expect(outside).toEqual([]);
});

test("the theme picked is kept, and System follows the system", async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const light = await background();
  await page.locator(".foot [data-theme-set=dark]").click();
  const dark = await background();
  expect(dark).not.toBe(light);
  await page.reload();
  expect(await background()).toBe(dark);
  await page.locator(".foot [data-theme-set=system]").click();
  expect(await background()).toBe(light);
});

test("a menu closes with Escape and gives the focus back", async ({ page }) => {
  await page.goto("/");
  const menu = page.locator(".top .themes");
  await menu.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveAttribute("open", "");
  await menu.locator("button").first().focus();
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await expect(menu.locator("summary")).toBeFocused();
});

test("before the release, nothing offers to install", async ({ page }) => {
  test.skip(RELEASED);
  await page.goto("/");
  await expect(page.locator(".badge")).toHaveText("Coming soon");
  await expect(page.locator(".ways .soon")).toHaveCount(2);
  for (const path of ["/", "/cli", "/pt-br/", "/pt-br/cli", "/es/", "/es/cli"]) {
    await page.goto(path);
    await expect(page.locator("[data-copy^=brew], a[href*='/releases/latest']")).toHaveCount(0);
  }
});

test("the copy buttons copy their own command", async ({ page }) => {
  test.skip(!RELEASED);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text) => { window.copied = text; } } });
  });
  await page.goto("/");
  const buttons = page.locator(".ways .command button");
  for (const [index, cask] of ["mobclean", "mobclean-cli"].entries()) {
    await buttons.nth(index).click();
    await expect(buttons.nth(index)).toContainText("Copied");
    expect(await page.evaluate(() => window.copied)).toBe(`brew install --cask pierrevieira/tap/${cask}`);
  }
});

test.describe("download", () => {
  test.skip(!RELEASED);
  for (const [name, touch] of [["Win32", 0], ["Linux x86_64", 0], ["iPhone", 5], ["MacIntel", 5]]) {
    test(`${name} with ${touch} touch points gets a notice`, async ({ page }) => {
      await platform(page, name, touch);
      await page.goto("/");
      await page.locator(".hero [data-mac-only]").click();
      const notice = page.getByRole("dialog");
      await expect(notice).toBeVisible();
      await expect(notice.locator("[data-anyway]")).toHaveAttribute("href", /releases\/latest$/);
      await page.keyboard.press("Escape");
      await expect(notice).toBeHidden();
    });
  }

  test("a Mac goes straight to it", async ({ page }) => {
    await platform(page, "MacIntel");
    await page.route("https://github.com/**", (route) => route.fulfill({ body: "release" }));
    await page.goto("/");
    await page.locator(".hero [data-mac-only]").click();
    await expect(page).toHaveURL(/releases\/latest$/);
  });
});

test.describe("header", () => {
  test("stays on screen, and its links reach their sections clear of it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const header = page.locator("[data-top]");
    for (const id of ["decide", "install", "faq"]) {
      await header.locator(`.links a[href$="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      const bar = await header.boundingBox();
      const title = await page.locator(`#${id} h2`).boundingBox();
      expect(bar.y, id).toBe(0);
      expect(title.y, id).toBeGreaterThan(bar.y + bar.height);
      expect(title.y, id).toBeLessThan(400);
    }
    await header.locator('.links a[href$="cli"]').click();
    await page.locator('.toc a[href="#flags"]').click();
    expect((await page.locator("#flags").boundingBox()).y).toBeGreaterThan((await header.boundingBox()).height);
  });

  for (const [width, height] of [[1280, 640], [1280, 800], [1440, 1000], [375, 667], [375, 812]]) {
    test(`leaves the story's window and caption in sight at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const path of ["/", "/pt-br/", "/es/"]) {
        await page.goto(path);
        await page.evaluate(() => { const s = document.querySelector("[data-story]"); scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight); });
        const [bar, window, caption] = await Promise.all(["[data-top]", "[data-window]", '[data-cap="app"]'].map((s) => page.locator(s).boundingBox()));
        expect(window.y, path).toBeGreaterThanOrEqual(bar.y + bar.height);
        expect(caption.y + caption.height, path).toBeLessThanOrEqual(height);
      }
    });
  }

  test("fits its width, whatever it holds", async ({ page }) => {
    for (const width of [320, 360, 375, 640, 1024, 1141, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      for (const path of ["/", "/pt-br/", "/es/cli"]) {
        await page.goto(path);
        await page.evaluate(() => scrollTo(0, 1200));
        // The page clips what overflows it, so a scroll width wouldn't tell.
        const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".top a, .top summary")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().right)));
        expect(right, `${path} at ${width}`).toBeLessThanOrEqual(width);
      }
    }
  });

  test("leaves the link to skip it in sight", async ({ page }) => {
    await page.goto("/");
    await page.locator(".skip").focus();
    expect(await page.evaluate(() => {
      const box = document.querySelector(".skip").getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2).className;
    })).toBe("skip");
  });

  test("offers the download once the hero's is out of sight", async ({ page }) => {
    test.skip(!RELEASED);
    await page.goto("/");
    const get = page.locator(".top .get");
    await expect(get).toBeHidden();
    await page.evaluate(() => scrollTo(0, 900));
    await expect(get).toBeVisible();
    await page.goto("/cli");
    await expect(get).toBeVisible();
  });
});

test.describe("story", () => {
  test("scrolling turns the terminal into the app", async ({ page }) => {
    await page.goto("/");
    const app = page.locator("[data-layer=app]");
    expect(await app.evaluate((el) => getComputedStyle(el).clipPath)).toContain("circle(0px");
    await page.evaluate(() => {
      const story = document.querySelector("[data-story]");
      scrollTo(0, story.offsetTop + story.offsetHeight - innerHeight);
    });
    await expect.poll(() => app.evaluate((el) => getComputedStyle(el).clipPath)).toBe("none");
  });

  test("with reduced motion both windows just show", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveAttribute("data-motion", "on");
    const [term, app] = await Promise.all(["term", "app"].map((l) => page.locator(`[data-layer=${l}]`).boundingBox()));
    expect(app.y).toBeGreaterThan(term.y + term.height - 1);
    // Each caption is under its own window.
    const [termCaption, appCaption] = await Promise.all(["term", "app"].map((l) => page.locator(`[data-cap=${l}]`).boundingBox()));
    expect(termCaption.y).toBeGreaterThan(term.y + term.height - 1);
    expect(termCaption.y + termCaption.height).toBeLessThan(app.y);
    expect(appCaption.y).toBeGreaterThan(app.y + app.height - 1);
  });
});

test.describe("demo", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("cleans what is ticked, keeps the rest, and starts over", async ({ page }) => {
    await page.goto("/");
    const demo = page.getByRole("group", { name: /Demo of the mobclean app/ });
    await expect(demo.locator("[data-clean]")).toHaveText("Clean 3 items · 7.3 GB…");
    await demo.getByRole("checkbox", { name: "shared-strings" }).uncheck();
    await demo.getByRole("checkbox", { name: "mac-app-sandbox" }).check();
    await demo.locator("[data-clean]").click();

    const sheet = demo.getByRole("alertdialog");
    await expect(sheet).toContainText("Remove 3 items?");
    await expect(sheet).toContainText("Frees 7.6 GB.");
    await expect(sheet).toContainText("never pushed");
    await sheet.getByRole("button", { name: "Remove 3 items" }).click();
    await expect(sheet).toContainText("All 3 items removed.");
    await sheet.getByRole("button", { name: "Close" }).click();

    await expect(demo.locator("[data-list=worktrees] [data-row]")).toHaveCount(3);
    await demo.getByRole("button", { name: /^History/ }).click();
    await expect(demo.locator("[data-list=history] [data-row]")).toHaveCount(3);
    await demo.getByRole("button", { name: "Start over" }).click();
    await expect(demo.locator("[data-clean]")).toHaveText("Clean 3 items · 7.3 GB…");
  });

  test("an item to keep can't be ticked, and Escape cancels", async ({ page }) => {
    await page.goto("/");
    const demo = page.locator("[data-demo]");
    await expect(demo.getByRole("checkbox", { name: "ios-runner-retry" })).toHaveCount(0);
    await demo.getByRole("button", { name: /ios-runner-retry/ }).click();
    await expect(demo.locator("[data-detail]")).toContainText("KEEP");
    await demo.locator("[data-clean]").click();
    await page.keyboard.press("Escape");
    await expect(demo.locator("[data-sheet]")).toBeHidden();
    await expect(demo.locator("[data-clean]")).toBeFocused();
  });
});

test("the demo waits for the terminal to turn into the app, and starts over on the way back", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("[data-demo]");
  await expect(demo).toHaveAttribute("inert", "");
  const end = () => page.evaluate(() => { const s = document.querySelector("[data-story]"); scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight); });
  await end();
  await expect(demo).not.toHaveAttribute("inert", "");
  await demo.locator("[data-clean]").click();
  await demo.locator("[data-sheet-ok]").click();
  await expect(demo.locator("[data-sheet-title]")).toHaveText("All 3 items removed.");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(demo).toHaveAttribute("inert", "");
  await end();
  await expect(demo.locator("[data-clean]")).toHaveText("Clean 3 items · 7.3 GB…");
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`no sideways scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/pt-br/", "/es/", "/pt-br/cli", "/es/cli", "/pt-br/privacy", "/es/terms"]) {
      await page.goto(path);
      // Text as wide as on the systems with the widest default fonts.
      await page.addStyleTag({ content: ":root { --text: Verdana, 'DejaVu Sans', sans-serif !important; }" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
    }
  });
}

for (const colorScheme of ["light", "dark"]) {
  for (const path of ["/", "/pt-br/", "/pt-br/cli", "/es/privacy"]) {
    test(`${path} has no accessibility violations in ${colorScheme}`, async ({ page }) => {
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
