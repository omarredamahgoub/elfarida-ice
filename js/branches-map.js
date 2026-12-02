/**
 * Interactive map of the company's branches.
 *
 * The page carries each branch as a plain list item (name, address and a Google
 * Maps link) inside `[data-branches]`, so the information is readable
 * and indexable without JavaScript. This script adds a small map above that
 * list with one labelled pin per branch; tapping or pressing Enter on a pin
 * opens the branch in Google Maps, which hands off to the Maps app on phones.
 *
 * Leaflet (self-hosted under /vendor) and the OpenStreetMap tiles are loaded
 * only when the map comes near the viewport, so pages that show it pay nothing
 * until a visitor scrolls to it.
 */
(function () {
  "use strict";

  var LEAFLET_JS = "/vendor/leaflet-1.9.4/leaflet.js";
  var LEAFLET_CSS = "/vendor/leaflet-1.9.4/leaflet.css";
  var TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  var ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a>';
  var leaflet = null;

  function loadInto(element) {
    return new Promise(function (resolve, reject) {
      element.onload = resolve;
      element.onerror = reject;
      document.head.appendChild(element);
    });
  }

  /**
   * Resolves once both the script and its stylesheet are in. Leaflet measures
   * each tooltip when it opens; without the stylesheet the label is still a
   * full-width block, so it would be placed hundreds of pixels off its pin.
   */
  function loadLeaflet() {
    if (leaflet) return leaflet;
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = LEAFLET_CSS;

    var script = document.createElement("script");
    script.src = LEAFLET_JS;
    script.async = true;

    leaflet = Promise.all([loadInto(css), loadInto(script)]).then(function () {
      return window.L;
    });
    return leaflet;
  }

  function readBranches(section) {
    var items = section.querySelectorAll("[data-lat][data-lng]");
    var branches = [];
    for (var i = 0; i < items.length; i++) {
      var lat = parseFloat(items[i].getAttribute("data-lat"));
      var lng = parseFloat(items[i].getAttribute("data-lng"));
      var link = items[i].querySelector("a[data-maps-link]");
      if (isFinite(lat) && isFinite(lng) && link) {
        branches.push({
          lat: lat,
          lng: lng,
          name: items[i].getAttribute("data-name") || "",
          url: link.href,
        });
      }
    }
    return branches;
  }

  function openInMaps(url) {
    window.open(url, "_blank", "noopener");
  }

  function render(L, canvas, branches) {
    var map = L.map(canvas, {
      scrollWheelZoom: false,
      dragging: !L.Browser.mobile,
      attributionControl: true,
    });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);

    var points = [];
    branches.forEach(function (branch) {
      var marker = L.marker([branch.lat, branch.lng], {
        title: branch.name,
        alt: branch.name,
        keyboard: true,
        icon: L.divIcon({
          className: "branch-pin",
          html: '<span class="branch-pin__dot" aria-hidden="true"></span>',
          iconSize: [28, 28],
          iconAnchor: [14, 28],
        }),
      }).addTo(map);
      marker
        .bindTooltip(branch.name, { permanent: true, direction: "top", offset: [0, -26] })
        .openTooltip();
      marker.on("click keypress", function (event) {
        var key = event.originalEvent && event.originalEvent.key;
        if (event.type === "keypress" && key !== "Enter" && key !== " ") return;
        openInMaps(branch.url);
      });
      points.push([branch.lat, branch.lng]);
    });

    if (points.length === 1) map.setView(points[0], 15);
    else map.fitBounds(points, { padding: [72, 72], maxZoom: 15 });
  }

  function mount(section) {
    var canvas = section.querySelector("[data-branches-canvas]");
    var branches = readBranches(section);
    if (!canvas || !branches.length) return;
    loadLeaflet().then(
      function (L) {
        render(L, canvas, branches);
      },
      function () {
        canvas.hidden = true;
      }
    );
  }

  function init() {
    var sections = Array.prototype.slice.call(document.querySelectorAll("[data-branches]"));
    if (!sections.length) return;
    if (!("IntersectionObserver" in window)) {
      sections.forEach(mount);
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          mount(entry.target);
        });
      },
      { rootMargin: "300px 0px" }
    );
    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
