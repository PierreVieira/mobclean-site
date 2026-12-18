// Runs in <head>, before the first paint: the language, the theme, the kind of device and whether the scroll story runs.
// site.js uses the two functions too.
function mobcleanLanguage(saved) {
  // The language to show: the one picked or, without one, the browser's first that the site has.
  var codes = { en: "en", pt: "pt-BR", es: "es" };
  var wanted = saved ? [saved] : navigator.languages || [navigator.language];
  return wanted.map(function (l) { return codes[l.slice(0, 2)]; }).find(Boolean) || "en";
}
function mobcleanTheme(theme) {
  document.documentElement.dataset.theme = theme;
  // The browser's own bars follow the theme picked; "system" gives each tag its color back.
  document.querySelectorAll('meta[name="theme-color"]').forEach(function (tag) {
    var dark = theme === "system" ? /dark/.test(tag.media) : theme === "dark";
    tag.content = dark ? "#07131b" : "#dcebf3";
  });
}
(function (root) {
  var saved = {};
  try { saved = { lang: localStorage.getItem("lang"), theme: localStorage.getItem("theme") }; } catch (e) { /* storage blocked */ }
  // The addresses with no language are English. They open in the visitor's, until the visitor picks one.
  var paths = { "pt-BR": "/pt-br", es: "/es" };
  if (!/^\/(pt-br|es)(\/|$)/.test(location.pathname)) {
    var path = paths[mobcleanLanguage(saved.lang)];
    if (path) location.replace(path + location.pathname + location.search + location.hash);
  }
  mobcleanTheme(/^(light|dark)$/.test(saved.theme) ? saved.theme : "system");
  // An iPad says it is a Mac, but has a touch screen.
  var mac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
  root.dataset.device = mac ? "mac" : "other";
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) root.dataset.motion = "on";
})(document.documentElement);
