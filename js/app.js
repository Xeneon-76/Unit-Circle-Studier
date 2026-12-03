/* App shell: navigation, segmented controls, and the unit-circle popup. */
(function () {
  "use strict";

  /* ---- Segmented controls with a sliding highlight ---- */

  function indicator(group) {
    let ind = group.querySelector(":scope > .seg-ind");
    if (!ind) {
      ind = document.createElement("span");
      ind.className = "seg-ind no-anim";
      group.prepend(ind);
    }
    return ind;
  }

  /** Move the highlight under the active button. `instant` skips the slide. */
  function placeIndicator(group, instant) {
    const ind = indicator(group);
    const active = group.querySelector(":scope > .active");
    if (!active || !active.offsetWidth) { ind.style.opacity = "0"; return; }
    if (instant || ind.style.opacity === "0") ind.classList.add("no-anim");
    ind.style.opacity = "1";
    ind.style.width = active.offsetWidth + "px";
    ind.style.transform = "translateX(" + active.offsetLeft + "px)";
    if (ind.classList.contains("no-anim")) {
      ind.getBoundingClientRect(); // apply the jump before re-enabling the transition
      requestAnimationFrame(() => ind.classList.remove("no-anim"));
    }
  }

  /** Activate `btn` within its group. Returns +1 if it moved right, -1 if left, 0 if unchanged. */
  function activate(group, btn) {
    const btns = [...group.querySelectorAll(":scope > button")];
    const from = btns.findIndex((b) => b.classList.contains("active"));
    const to = btns.indexOf(btn);
    btns.forEach((b) => b.classList.toggle("active", b === btn));
    placeIndicator(group);
    return from < 0 || from === to ? 0 : to > from ? 1 : -1;
  }

  function setSeg(groupSel, btn) {
    const group = document.querySelector(groupSel);
    if (!group || !btn) return 0;
    return activate(group, btn);
  }

  /** Slide content in from the side the user moved toward. */
  function swipe(el, dir) {
    if (!el || !dir) return;
    el.classList.remove("swipe-left", "swipe-right");
    void el.offsetWidth; // restart the animation
    el.classList.add(dir > 0 ? "swipe-right" : "swipe-left");
  }

  function initSegs() {
    const ro = new ResizeObserver((entries) => entries.forEach((e) => placeIndicator(e.target, true)));
    document.querySelectorAll(".seg, .main-nav").forEach((g) => {
      placeIndicator(g, true);
      ro.observe(g);
    });
  }

  function showSection(name) {
    const nav = document.querySelector(".main-nav");
    const dir = activate(nav, nav.querySelector('[data-section="' + name + '"]'));
    document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.id === name));
    swipe(document.getElementById(name), dir);
  }

  function showView(name) {
    const seg = document.getElementById("study-seg");
    const dir = activate(seg, seg.querySelector('[data-view="' + name + '"]'));
    document.querySelectorAll("#study .view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
    swipe(document.getElementById("view-" + name), dir);
  }

  /* ---- Modal ---- */
  let modalClose = null;
  const modal = () => document.getElementById("modal");

  /**
   * Open the unit-circle popup.
   * opts: { title (html), answer (html), deg, okLabel, onClose }
   */
  function openCircleModal(opts) {
    document.getElementById("modal-title").innerHTML = opts.title || "";
    document.getElementById("modal-answer").innerHTML = opts.answer || "";
    document.getElementById("modal-ok").textContent = opts.okLabel || "Close";
    modalClose = opts.onClose || null;
    modal().classList.remove("hidden");
    UnitCircle.render(document.getElementById("modal-circle"), { selected: opts.deg, unit: "both" });
    setTimeout(() => document.getElementById("modal-ok").focus(), 30);
  }

  function closeModal() {
    if (modal().classList.contains("hidden")) return;
    modal().classList.add("hidden");
    const cb = modalClose;
    modalClose = null;
    if (cb) cb();
  }

  const isModalOpen = () => !modal().classList.contains("hidden");

  window.App = { setSeg, swipe, openCircleModal, closeModal, isModalOpen, showSection };

  /* ---- Light / dark theme ---- */
  const THEME_KEY = "trigstudy.theme";
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById("theme-toggle");
    const next = theme === "dark" ? "light" : "dark";
    btn.setAttribute("aria-label", "Switch to " + next + " mode");
    btn.title = "Switch to " + next + " mode";
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* storage unavailable */ }
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    document.getElementById("theme-toggle").addEventListener("click", () =>
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")
    );

    document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => showSection(b.dataset.section)));
    document.querySelectorAll("#study-seg .seg-btn").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));

    document.getElementById("modal-ok").addEventListener("click", closeModal);
    document.getElementById("modal-x").addEventListener("click", closeModal);
    modal().addEventListener("click", (e) => { if (e.target === modal()) closeModal(); });
    document.addEventListener("keydown", (e) => {
      if (isModalOpen() && (e.key === "Escape" || e.key === "Enter")) { e.preventDefault(); closeModal(); }
    }, true);

    Study.init();
    Practice.init();
    initSegs();
  });
})();
