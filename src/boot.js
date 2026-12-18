// Runs in <head>, before the first paint: the language, the kind of device and whether the scroll story runs.
(function (root) {
  var saved = null;
  try { saved = localStorage.getItem("lang"); } catch (e) { /* storage blocked */ }
  // "/" is English. A first visit there goes to the browser's language, until the visitor picks one.
  if (location.pathname === "/") {
    var paths = { pt: "/pt-br/", es: "/es/" };
    var first = saved || (navigator.languages || [navigator.language]).map(function (l) { return l.slice(0, 2); })
      .find(function (l) { return l === "en" || paths[l]; });
    var path = first && paths[first.slice(0, 2)];
    if (path) location.replace(path + location.search + location.hash);
  }
  // An iPad says it is a Mac, but has a touch screen.
  var mac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
  root.dataset.device = mac ? "mac" : "other";
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) root.dataset.motion = "on";
})(document.documentElement);
