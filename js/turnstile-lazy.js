/**
 * Loads the Cloudflare Turnstile widget only when a visitor starts using a
 * protected form.
 *
 * The Turnstile script and the challenge frame it opens weigh about 1.7 MB.
 * Loading them with the page made every visitor pay that cost, including the
 * large majority who never touch the quote form, and it sat on the main thread
 * during the first seconds that decide the page's speed scores. This loader
 * injects the script once, the first time a form containing a `.cf-turnstile`
 * box is focused, tapped or clicked. The challenge then completes while the
 * visitor is still typing. Turnstile renders every `.cf-turnstile` container it
 * finds when the script runs, so the containers keep their markup and
 * callbacks. A form submitted before the token exists is still accepted by
 * /api/quote, which treats a missing token as unverified rather than invalid.
 */
(function () {
  "use strict";

  var SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js";
  var TRIGGERS = ["focusin", "pointerdown", "touchstart"];
  var loaded = false;

  function load() {
    if (loaded) return;
    loaded = true;
    var script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    document.head.appendChild(script);
  }

  function init() {
    var boxes = document.querySelectorAll(".cf-turnstile");
    for (var i = 0; i < boxes.length; i++) {
      var target = boxes[i].closest("form") || boxes[i].parentElement;
      for (var j = 0; j < TRIGGERS.length; j++) {
        target.addEventListener(TRIGGERS[j], load, { once: true, passive: true });
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
