// Draws the README's opening image, docs/images/readme-hero-{light,dark}.webp: the page itself, at a desktop's width and
// at a phone's, laid out by hero.html. Each capture is the real page, so running this again (npm run readme-hero) after a
// change to the page brings the image up to date.
import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { build } from "../build.mjs";

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const ROOT = resolve(import.meta.dirname, "../..");
build();
const server = createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  const file = join(ROOT, "dist", path.endsWith("/") ? `${path}index.html` : path);
  if (!existsSync(file)) return response.writeHead(404).end();
  return response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((ready) => { server.listen(0, "127.0.0.1", ready); });
const address = `http://127.0.0.1:${server.address().port}/`;

const DEVICES = {
  desktop: { context: { viewport: { width: 1440, height: 900 } }, is: { platform: "MacIntel", maxTouchPoints: 0 } },
  phone: { context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, is: { platform: "iPhone", maxTouchPoints: 5 } },
};
const browser = await chromium.launch();
try {
  const images = join(ROOT, "docs/images");
  mkdirSync(images, { recursive: true });
  for (const theme of ["light", "dark"]) {
    const slots = { theme };
    for (const [name, device] of Object.entries(DEVICES)) {
      // Reduced motion: the terminal is all printed, not typing.
      const context = await browser.newContext({ ...device.context, deviceScaleFactor: 2, colorScheme: theme, locale: "en-US", reducedMotion: "reduce" });
      const page = await context.newPage();
      // The page tells a Mac from a phone by these (src/boot.js), whatever runs this script.
      await page.addInitScript((is) => {
        for (const [name, value] of Object.entries(is)) Object.defineProperty(navigator, name, { get: () => value });
      }, device.is);
      const response = await page.goto(address, { waitUntil: "networkidle" });
      if (!response?.ok()) throw new Error(`The page answered ${response?.status()}`);
      slots[name] = (await page.screenshot()).toString("base64");
      await context.close();
    }
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    await page.setContent(readFileSync(join(import.meta.dirname, "hero.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, slot) => {
      if (!(slot in slots)) throw new Error(`hero.html: nothing for {{${slot}}}`);
      return slots[slot];
    }));
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    // Playwright itself writes no WebP.
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
    const { data } = await devtools.send("Page.captureScreenshot", { format: "webp", quality: 90 });
    writeFileSync(join(images, `readme-hero-${theme}.webp`), Buffer.from(data, "base64"));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
