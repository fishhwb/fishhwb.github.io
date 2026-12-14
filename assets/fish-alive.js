/* FISH HWB — alive layer behaviour.
   Dive progress, scroll reveal (including cards injected later by the
   project/world/gallery pipelines), active-section nav, card spotlight/tilt
   and click bubbles. No canvas, no animation loop: pointer work is
   rAF-throttled and bubbles are capped, short-lived DOM nodes.
   Reduced-motion users get none of it; low-power devices get the reveal and
   progress bar only. */
(function () {
  "use strict";

  var root = document.documentElement;
  var body = document.body;
  if (!body) return;

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var lowPower =
    saveData ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);

  if (lowPower) body.classList.add("alive-lite");

  function syncVisibility() {
    body.classList.toggle("alive-hidden", document.hidden);
  }
  document.addEventListener("visibilitychange", syncVisibility);
  syncVisibility();

  /* ---- dive progress: header bar + deepening vignette ------------------ */
  var head = document.querySelector(".site-head");
  if (head && !head.querySelector(".alive-divebar")) {
    var bar = document.createElement("div");
    bar.className = "alive-divebar";
    bar.setAttribute("aria-hidden", "true");
    head.appendChild(bar);
  }
  function setDive(depth) {
    var ratio = Math.max(0, Math.min(1, (Number(depth) || 0) / 4500));
    root.style.setProperty("--dive", ratio.toFixed(4));
  }
  setDive(window.fishDepth || 0);
  window.addEventListener("depth", function (event) {
    setDive(event.detail && event.detail.depth);
  });

  if (reducedMotion) return;
  root.classList.add("alive-js");

  /* ---- scroll reveal ---------------------------------------------------- */
  var revealSelector =
    ".sec-head, .discipline, .project-v2, .world-card-v2, .gallery-item," +
    " .artist, .patreon, .posts li, .crew > div, .facts div, .zone span";
  var revealObserver = null;

  function watchReveal(scope) {
    if (!revealObserver) return;
    var nodes = [];
    if (scope.nodeType === 1 && scope.matches(revealSelector)) nodes.push(scope);
    if (scope.querySelectorAll) {
      scope.querySelectorAll(revealSelector).forEach(function (el) { nodes.push(el); });
    }
    nodes.forEach(function (el, i) {
      if (el.classList.contains("alive-reveal")) return;
      el.classList.add("alive-reveal");
      el.style.setProperty("--reveal-delay", (i % 4) * 80 + "ms");
      revealObserver.observe(el);
    });
  }

  if ("IntersectionObserver" in window) {
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    watchReveal(document);
    /* Project/world/gallery cards arrive after fetch; reveal those too. */
    if ("MutationObserver" in window) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          mutation.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) watchReveal(node);
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
    /* Safety net: nothing may stay hidden behind a failed observer. */
    window.setTimeout(function () {
      document.querySelectorAll(".alive-reveal").forEach(function (el) {
        el.classList.add("is-visible");
      });
    }, 2200);
  }

  /* ---- active section in the nav ---------------------------------------- */
  var navLinks = {};
  document.querySelectorAll(".links a[href^='#']").forEach(function (link) {
    navLinks[link.getAttribute("href").slice(1)] = link;
  });
  if ("IntersectionObserver" in window && Object.keys(navLinks).length) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Object.keys(navLinks).forEach(function (id) {
          navLinks[id].classList.toggle("alive-current", id === entry.target.id);
        });
      });
    }, { rootMargin: "-38% 0px -52% 0px" });
    Object.keys(navLinks).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) navObserver.observe(section);
    });
  }

  if (!finePointer || lowPower) return;

  /* ---- card spotlight + discipline tilt ---------------------------------- */
  var spotlightSelector =
    ".discipline, .project-v2, .world-card-v2, .gallery-item, .artist, .patreon, .posts li";
  var activeCard = null, cardQueued = false, lastEvent = null;

  function resetCard(card) {
    if (!card) return;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
  }
  function paintCard() {
    cardQueued = false;
    if (!activeCard || !lastEvent) return;
    var rect = activeCard.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = (lastEvent.clientX - rect.left) / rect.width;
    var y = (lastEvent.clientY - rect.top) / rect.height;
    activeCard.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
    activeCard.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    if (activeCard.classList.contains("discipline")) {
      activeCard.style.setProperty("--ry", ((x - 0.5) * 8).toFixed(2) + "deg");
      activeCard.style.setProperty("--rx", ((0.5 - y) * 8).toFixed(2) + "deg");
    }
  }
  document.addEventListener("pointermove", function (event) {
    var card = event.target && event.target.closest
      ? event.target.closest(spotlightSelector)
      : null;
    if (card !== activeCard) {
      resetCard(activeCard);
      activeCard = card;
    }
    if (!activeCard) return;
    lastEvent = event;
    if (!cardQueued) {
      cardQueued = true;
      window.requestAnimationFrame(paintCard);
    }
  }, { passive: true });
  document.addEventListener("pointerout", function (event) {
    if (activeCard && !activeCard.contains(event.relatedTarget)) {
      resetCard(activeCard);
      activeCard = null;
    }
  }, { passive: true });

  /* ---- bubbles: a burst on click, a sparse trail while moving ----------- */
  var liveBubbles = 0;
  var MAX_BUBBLES = 26;

  function spawnBubble(x, y, big) {
    if (liveBubbles >= MAX_BUBBLES || document.hidden) return;
    liveBubbles += 1;
    var bubble = document.createElement("span");
    bubble.className = "alive-bubble";
    bubble.setAttribute("aria-hidden", "true");
    var size = big ? 12 + Math.random() * 22 : 6 + Math.random() * 10;
    bubble.style.width = size + "px";
    bubble.style.height = size + "px";
    bubble.style.left = x + (Math.random() * 36 - 18) + "px";
    bubble.style.top = y + (Math.random() * 20 - 10) + "px";
    bubble.style.setProperty("--sway", (Math.random() * 56 - 28).toFixed(0) + "px");
    bubble.style.setProperty("--climb", (110 + Math.random() * 130).toFixed(0) + "px");
    bubble.style.setProperty("--rise", (1.25 + Math.random() * 0.9).toFixed(2) + "s");
    document.body.appendChild(bubble);
    window.setTimeout(function () {
      bubble.remove();
      liveBubbles -= 1;
    }, 2300);
  }

  document.addEventListener("pointerdown", function (event) {
    if (event.target.closest("input, textarea, select, iframe")) return;
    var ripple = document.createElement("span");
    ripple.className = "alive-ripple";
    ripple.setAttribute("aria-hidden", "true");
    ripple.style.left = event.clientX + "px";
    ripple.style.top = event.clientY + "px";
    document.body.appendChild(ripple);
    window.setTimeout(function () { ripple.remove(); }, 800);
    for (var i = 0; i < 7; i += 1) spawnBubble(event.clientX, event.clientY, true);
  }, { passive: true });

  var lastTrailAt = 0, lastTrailX = 0, lastTrailY = 0;
  document.addEventListener("pointermove", function (event) {
    var now = performance.now();
    var moved = Math.hypot(event.clientX - lastTrailX, event.clientY - lastTrailY);
    if (now - lastTrailAt < 260 || moved < 90) return;
    lastTrailAt = now;
    lastTrailX = event.clientX;
    lastTrailY = event.clientY;
    spawnBubble(event.clientX, event.clientY, false);
  }, { passive: true });
})();
