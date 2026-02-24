(function () {
  "use strict";

  if (typeof window.__variantBadgeCleanup === "function") {
    window.__variantBadgeCleanup();
  }

  var POLL_INTERVAL_MS = 300;
  var TRANSITION_MS = 280;

  var IMAGE_CONTAINER_SELECTORS = [
    ".product__media-wrapper",
    ".product-single__media-wrapper",
    ".product-single__media",
    ".product__media",
    ".product__main-photos",
    "[data-product-media-container]",
    "[data-media-id]",
    ".product-featured-media",
    ".product__photo-container",
    ".product-image-main",
    ".main-image-wrapper",
  ];

  var variantMap = {};
  var badgeEl = null;
  var lastVariantId = null;
  var pollTimer = null;
  var observer = null;
  var boundFormHandler = null;

  function getProductPath() {
    var path = window.location.pathname.replace(/\/$/, "");
    if (path.indexOf("/products/") === -1) return null;
    return path + ".js";
  }

  function getVariantIdFromURL() {
    var params = new URLSearchParams(window.location.search);
    var v = params.get("variant");
    return v ? String(v) : null;
  }

  function findImageContainer() {
    for (var i = 0; i < IMAGE_CONTAINER_SELECTORS.length; i++) {
      var el = document.querySelector(IMAGE_CONTAINER_SELECTORS[i]);
      if (el) return el;
    }

    var imgs = document.querySelectorAll("img");
    for (var j = 0; j < imgs.length; j++) {
      var s = imgs[j].src || "";
      var isShopify =
        s.indexOf("cdn.shopify.com") !== -1 ||
        s.indexOf("myshopify.com/cdn/") !== -1 ||
        s.indexOf("/cdn/shop/") !== -1;
      if (isShopify && imgs[j].parentElement) {
        return imgs[j].parentElement;
      }
    }
    return null;
  }

  function injectStyles() {
    var style = document.createElement("style");
    style.id = "__variant-badge-styles";
    style.textContent = [
      "#__variant-badge {",
      "  position: absolute;",
      "  top: 12px;",
      "  left: 12px;",
      "  z-index: 9999;",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 6px;",
      "  padding: 6px 14px;",
      "  background: rgba(0, 0, 0, 0.75);",
      "  backdrop-filter: blur(8px);",
      "  -webkit-backdrop-filter: blur(8px);",
      "  color: #fff;",
      "  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;",
      "  font-size: 13px;",
      "  font-weight: 600;",
      "  letter-spacing: 0.6px;",
      "  text-transform: uppercase;",
      "  border-radius: 20px;",
      "  box-shadow: 0 2px 8px rgba(0,0,0,0.25);",
      "  pointer-events: none;",
      "  opacity: 1;",
      "  transform: translateY(0);",
      "  transition: opacity " + TRANSITION_MS + "ms ease, transform " + TRANSITION_MS + "ms ease;",
      "}",
      "#__variant-badge.--hidden {",
      "  opacity: 0;",
      "  transform: translateY(-6px);",
      "}",
      "#__variant-badge-dot {",
      "  width: 8px;",
      "  height: 8px;",
      "  border-radius: 50%;",
      "  background: #4ade80;",
      "  flex-shrink: 0;",
      "}",
    ].join("\n");
    document.head.appendChild(style);
  }

  function createBadge(container) {
    var computed = window.getComputedStyle(container);
    if (computed.position === "static") {
      container.style.position = "relative";
    }

    badgeEl = document.createElement("div");
    badgeEl.id = "__variant-badge";
    badgeEl.classList.add("--hidden");
    badgeEl.innerHTML = '<span id="__variant-badge-dot"></span><span id="__variant-badge-text"></span>';
    container.appendChild(badgeEl);
  }

  function updateBadge(name) {
    if (!badgeEl || !name) return;

    badgeEl.classList.add("--hidden");

    setTimeout(function () {
      var textEl = document.getElementById("__variant-badge-text");
      if (textEl) textEl.textContent = name;
      badgeEl.classList.remove("--hidden");
    }, TRANSITION_MS);
  }

  function resolveVariantName(variantId) {
    if (!variantId) return null;
    return variantMap[String(variantId)] || null;
  }

  function handleVariantChange() {
    var vid = getVariantIdFromURL();
    if (!vid || vid === lastVariantId) return;

    lastVariantId = vid;
    var name = resolveVariantName(vid);
    if (name) {
      updateBadge(name);
    }
  }

  function attachFormListeners() {
    var selects = document.querySelectorAll(
      'form[action*="/cart/add"] select, ' +
      'form[action*="/cart/add"] input[type="radio"], ' +
      '[data-product-form] select, ' +
      '[data-product-form] input[type="radio"], ' +
      '.product-form select, ' +
      '.product-form input[type="radio"]'
    );

    boundFormHandler = function () {
      setTimeout(handleVariantChange, 50);
    };

    selects.forEach(function (el) {
      el.addEventListener("change", boundFormHandler);
    });
  }

  function attachURLPoll() {
    var lastHref = window.location.href;
    pollTimer = setInterval(function () {
      if (window.location.href !== lastHref) {
        lastHref = window.location.href;
        handleVariantChange();
      }
    }, POLL_INTERVAL_MS);
  }

  function attachMutationObserver(container) {
    observer = new MutationObserver(function () {
      handleVariantChange();
    });

    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "srcset", "style"],
    });
  }

  function cleanup() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
    }

    if (boundFormHandler) {
      var selects = document.querySelectorAll(
        'form[action*="/cart/add"] select, ' +
        'form[action*="/cart/add"] input[type="radio"], ' +
        '[data-product-form] select, ' +
        '[data-product-form] input[type="radio"], ' +
        '.product-form select, ' +
        '.product-form input[type="radio"]'
      );
      selects.forEach(function (el) {
        el.removeEventListener("change", boundFormHandler);
      });
      boundFormHandler = null;
    }

    var badge = document.getElementById("__variant-badge");
    if (badge) badge.remove();

    var style = document.getElementById("__variant-badge-styles");
    if (style) style.remove();

    badgeEl = null;
    lastVariantId = null;
    delete window.__variantBadgeCleanup;
  }

  function init() {
    var productPath = getProductPath();
    if (!productPath) {
      console.warn("[VariantBadge] Not on a Shopify product page.");
      return;
    }

    fetch(productPath)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (product) {
        var colorOptionIndex = -1;
        if (product.options) {
          for (var i = 0; i < product.options.length; i++) {
            if (product.options[i].name.toLowerCase() === "color" ||
                product.options[i].name.toLowerCase() === "colour") {
              colorOptionIndex = product.options[i].position;
              break;
            }
          }
        }

        product.variants.forEach(function (v) {
          var label;
          if (colorOptionIndex > 0) {
            label = v["option" + colorOptionIndex];
          } else {
            label = v.title;
          }
          variantMap[String(v.id)] = label;
        });

        var container = findImageContainer();
        if (!container) {
          console.warn("[VariantBadge] Could not find a product image container.");
          return;
        }

        injectStyles();
        createBadge(container);

        var initialId = getVariantIdFromURL() || String(product.variants[0].id);
        lastVariantId = initialId;
        var initialName = resolveVariantName(initialId);

        var textEl = document.getElementById("__variant-badge-text");
        if (textEl) textEl.textContent = initialName || product.variants[0].title;

        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            badgeEl.classList.remove("--hidden");
          });
        });

        attachFormListeners();
        attachURLPoll();
        attachMutationObserver(container);

        window.__variantBadgeCleanup = cleanup;

        console.log(
          "%c[VariantBadge]%c Initialized — tracking %d variants. Run window.__variantBadgeCleanup() to remove.",
          "color: #4ade80; font-weight: bold",
          "color: inherit",
          product.variants.length
        );
      })
      .catch(function (err) {
        console.error("[VariantBadge] Failed to load product data:", err);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
