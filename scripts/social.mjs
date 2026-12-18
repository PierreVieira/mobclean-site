// Draws static/social/<language>.png, the card a shared link shows, and static/apple-touch-icon.png. Run it by hand
// (npm run social) when the title or the look changes, and commit the images.
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { LANGUAGES } from "./build.mjs";

const font = readFileSync("static/fonts/sn-pro-latin.woff2").toString("base64");
const icon = readFileSync("static/icon.svg", "utf8");
const rows = (strings) => [
  ["REMOVE", "rm", "remove", "remove-compose-multiplatform", "3.4"],
  ["REMOVE", "rm", "remove", "watch-page-drag-minimize", "2.1"],
  ["REVIEW", "rv", "review", "mac-app-sandbox", "2.1"],
  ["KEEP", "kp", "keep", "ios-runner-retry", "0.9"],
].map(([word, kind, key, name, gb]) => ({ word, kind, name, gb, label: strings[`app.${key}`] }));

const card = (strings) => `<!DOCTYPE html><style>
  @font-face { font-family: SN; src: url(data:font/woff2;base64,${font}); font-weight: 400 900; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; background: #dcebf3; color: #0c2231; font-family: SN; }
  .brand { position: absolute; left: 64px; top: 54px; display: flex; align-items: center; gap: 16px; font-size: 38px; font-weight: 700; }
  .brand svg { width: 60px; }
  h1 { position: absolute; left: 64px; top: 138px; width: 1070px; font-size: 68px; line-height: 1.04; font-weight: 800; letter-spacing: -.025em; text-wrap: balance; }
  .win { position: absolute; left: 64px; top: 320px; width: 1072px; height: 360px; border-radius: 22px; overflow: hidden; box-shadow: 0 30px 70px -16px rgb(12 50 78 / .5); }
  .layer { position: absolute; inset: 0; padding: 34px 40px; display: grid; align-content: start; gap: 12px; }
  .term { background: #0c1c27; color: #d9e6ee; font: 25px/48px ui-monospace, Menlo, monospace; }
  .app { background: #fff; color: #1d1d1f; font: 600 25px/48px system-ui; clip-path: circle(520px at 260px 130px); }
  .rim { position: absolute; left: -260px; top: -390px; width: 1040px; height: 1040px; border-radius: 50%; border: 7px solid; border-color: #8be9ff #f4c6ff #ffe6b8 #9af0dc; opacity: .95; }
  .layer p { display: grid; grid-template-columns: 190px 1fr 130px; }
  .layer p :last-child { text-align: right; }
  .term .rm { color: #67d0fa; } .term .rv { color: #ffb54d; } .term .kp { color: #8ba3b3; }
  .app b { justify-self: start; align-self: center; width: 146px; border-radius: 12px; font-size: 19px; line-height: 38px; text-align: center; }
  .app .rm { background: #daf0fb; color: #035d93; } .app .rv { background: #ffedd4; color: #8a3f00; } .app .kp { background: #ececee; color: #55555a; }
</style><div class="brand">${icon}mobclean</div><h1>${strings["hero.title"]}</h1>
<div class="win"><div class="layer term">${rows(strings).map((r) => `<p><b class="${r.kind}">${r.word}</b><span>${r.name}</span><span>${r.gb}G</span></p>`).join("")}</div>
<div class="layer app">${rows(strings).map((r) => `<p><b class="${r.kind}">${r.label}</b><span>${r.name}</span><span>${strings["app.gb"].replace("{n}", Number(r.gb).toLocaleString(strings.code))}</span></p>`).join("")}</div><div class="rim"></div></div>`;

const browser = await chromium.launch();
mkdirSync("static/social", { recursive: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const { code } of LANGUAGES) {
  await page.setContent(card({ ...JSON.parse(readFileSync(`strings/${code}.json`, "utf8")), code }));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `static/social/${code}.png` });
}
await page.setViewportSize({ width: 180, height: 180 });
// iOS rounds the corners itself.
await page.setContent(`<style>body { margin: 0 } svg { display: block; width: 180px }</style>${icon.replace('rx="26"', "")}`);
await page.screenshot({ path: "static/apple-touch-icon.png" });
await browser.close();
