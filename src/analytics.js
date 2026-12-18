// Google Analytics of the site's own Firebase project, mobclean-site. Only mobclean.app is counted: anywhere else, such as
// `npm run dev`, nothing is loaded or sent. One browser test poses as mobclean.app, with every outside request blocked.
// docs/analytics.md lists every event.
(() => {
  const MEASUREMENT_ID = "G-5Q7NJ3X4MS";
  window.track = () => {};
  if (location.hostname !== "mobclean.app") return;

  window.dataLayer = [];
  function gtag() { window.dataLayer.push(arguments); }
  // Denied before anything else and never asked for: no cookies and no id kept in the browser, as the privacy policy says.
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" });
  gtag("js", new Date());
  gtag("config", MEASUREMENT_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  window.track = (name, params) => gtag("event", name, params);

  // The tag comes once the page has loaded, out of the first paint's way.
  addEventListener("load", () => {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    document.head.append(script);
  });

  // data-track holds an event, or event:item, on a link or a button; the part of the page it is in is the origin.
  const PARTS = { ".top": "header", ".hero": "hero", ".install": "install", ".source": "source", ".foot": "footer", "dialog": "notice" };
  addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-track]") : null;
    // Prevented: a download that opened the notice instead.
    if (!target || (event.defaultPrevented && target.dataset.track.startsWith("download"))) return;
    const [name, item] = target.dataset.track.split(":");
    const part = Object.keys(PARTS).find((selector) => target.closest(selector));
    window.track(name, { ...(item && { item }), origin: PARTS[part] ?? "content" });
  });
  document.querySelectorAll(".faq details").forEach((question, index) => {
    question.addEventListener("toggle", () => { if (question.open) window.track("faq_open", { question: `q${index + 1}` }); });
  });
})();
