/* App shell: navigation, segmented controls, and the unit-circle popup. */
(function () {
  "use strict";

  function setSeg(groupSel, btn) {
    document.querySelectorAll(groupSel + " .seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
  }

  function showSection(name) {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.section === name));
    document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.id === name));
  }

  function showView(name) {
    document.querySelectorAll(".sub-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
    document.querySelectorAll("#study .view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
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

  window.App = { setSeg, openCircleModal, closeModal, isModalOpen, showSection };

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
    document.querySelectorAll(".sub-btn").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));

    document.getElementById("modal-ok").addEventListener("click", closeModal);
    document.getElementById("modal-x").addEventListener("click", closeModal);
    modal().addEventListener("click", (e) => { if (e.target === modal()) closeModal(); });
    document.addEventListener("keydown", (e) => {
      if (isModalOpen() && (e.key === "Escape" || e.key === "Enter")) { e.preventDefault(); closeModal(); }
    }, true);

    Study.init();
    Practice.init();
  });
})();
