/* SVG unit circle renderer, shared by the Study view and the Practice popup. */
(function () {
  "use strict";
  const T = window.Trig;
  const NS = "http://www.w3.org/2000/svg";
  const R = 100; // circle radius in SVG units
  const POINTS = T.ANGLES.filter((a) => a < 360);

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  const px = (deg, r = R) => r * Math.cos(T.rad(deg));
  const py = (deg, r = R) => -r * Math.sin(T.rad(deg));

  function text(parent, x, y, str, cls) {
    const t = el("text", { x, y, class: cls || "", "text-anchor": "middle", "dominant-baseline": "middle" }, parent);
    t.textContent = str;
    return t;
  }

  /**
   * HTML label placed in the SVG (via foreignObject) so it can use the same math
   * typesetting as the rest of the app (drawn square roots, stacked fractions).
   * CSS px inside it are SVG units, so it scales with the circle.
   */
  function htmlLabel(parent, x, y, html, cls) {
    const W = 160, H = 44;
    const fo = el("foreignObject", { x: x - W / 2, y: y - H / 2, width: W, height: H, class: "uc-fo" }, parent);
    const box = document.createElement("div");
    box.className = "uc-fo-box";
    box.innerHTML = '<span class="' + cls + '">' + html + "</span>";
    fo.appendChild(box);
    return fo;
  }

  function coordHtml(deg, inline) {
    const f = inline ? T.fmtInline : T.fmt;
    return "(" + f(T.exact("cos", deg)) + ",&nbsp;" + f(T.exact("sin", deg)) + ")";
  }

  /** Coordinates "(√3/2, 1/2)" as plain text for SVG labels. */
  function coordText(deg) {
    return "(" + T.plain(T.exact("cos", deg)) + ", " + T.plain(T.exact("sin", deg)) + ")";
  }

  /**
   * Render a unit circle into `container`.
   * opts.selected     – angle in degrees to highlight (may be negative or past 360, e.g. -45, 390)
   * opts.onSelect     – click handler (deg) for the angle points; makes the circle interactive
   * opts.showCoords   – show (cos, sin) next to every point
   * opts.unit         – "rad" | "deg" | "both" for the angle labels
   */
  function render(container, opts = {}) {
    container.innerHTML = "";
    const pad = opts.showCoords ? 92 : 62;
    const size = R + pad;
    const svg = el("svg", {
      viewBox: `${-size} ${-size} ${size * 2} ${size * 2}`,
      class: "unit-circle" + (opts.onSelect ? " interactive" : ""),
      role: "img",
      "aria-label": "Unit circle",
    }, container);

    // Axes and circle
    // axes stop at the circle so they don't run into the angle labels
    el("line", { x1: -R, y1: 0, x2: R, y2: 0, class: "uc-axis" }, svg);
    el("line", { x1: 0, y1: -R, x2: 0, y2: R, class: "uc-axis" }, svg);
    el("circle", { cx: 0, cy: 0, r: R, class: "uc-circle" }, svg);

    // Faint spokes
    POINTS.forEach((d) => el("line", { x1: 0, y1: 0, x2: px(d), y2: py(d), class: "uc-spoke" }, svg));

    const sel = opts.selected;
    const hasSel = typeof sel === "number";
    const selNorm = hasSel ? ((sel % 360) + 360) % 360 : null;

    // Highlight: sweep arc, radius, reference triangle
    if (hasSel) {
      const g = el("g", { class: "uc-highlight" }, svg);
      if (sel !== 0) {
        const r = 26;
        const large = Math.abs(sel) > 180 ? 1 : 0;
        const sweep = sel > 0 ? 0 : 1; // SVG y is flipped: CCW on screen = sweep 0
        if (Math.abs(sel) >= 360) {
          // more than a full turn: a spiral that widens a little each turn, so the turns can be counted
          const step = sel > 0 ? 4 : -4;
          const pt = (t) => { const rr = r + (7 * Math.abs(t)) / 360; return px(t, rr).toFixed(2) + " " + py(t, rr).toFixed(2); };
          let d = "M " + pt(0);
          for (let t = step; Math.abs(t) < Math.abs(sel); t += step) d += " L " + pt(t);
          d += " L " + pt(sel);
          el("path", { d, class: "uc-sweep", "marker-end": "url(#uc-arrow)" }, g);
        } else {
          el("path", {
            d: `M ${r} 0 A ${r} ${r} 0 ${large} ${sweep} ${px(sel, r)} ${py(sel, r)}`,
            class: "uc-sweep",
            "marker-end": "url(#uc-arrow)",
          }, g);
        }
      }
      const x = px(selNorm), y = py(selNorm);
      el("line", { x1: x, y1: 0, x2: x, y2: y, class: "uc-leg uc-leg-sin" }, g);
      el("line", { x1: 0, y1: 0, x2: x, y2: 0, class: "uc-leg uc-leg-cos" }, g);
      el("line", { x1: 0, y1: 0, x2: x, y2: y, class: "uc-radius" }, g);
    }

    // Arrow marker for the sweep arc
    const defs = el("defs", {}, svg);
    const m = el("marker", { id: "uc-arrow", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 3.2, markerHeight: 3.2, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M 0 0 L 10 5 L 0 10 z", class: "uc-arrowhead" }, m);

    // Points + labels
    const unit = opts.unit || "both";
    POINTS.forEach((d) => {
      const g = el("g", { class: "uc-point" + (selNorm === d ? " selected" : ""), "data-deg": d }, svg);
      const lx = px(d, R + 24), ly = py(d, R + 24);
      // A highlighted angle outside one turn (arcsin results, coterminal practice angles) keeps its own name, like −π/6 or 13π/6
      const shown = selNorm === d && hasSel && (sel < 0 || sel >= 360) ? sel : d;
      if (unit === "both") {
        text(g, lx, ly - 6, T.plain(T.degToRadStr(shown)), "uc-label uc-label-rad");
        text(g, lx, ly + 7, T.plain(shown + "°"), "uc-label uc-label-deg");
      } else {
        text(g, lx, ly, T.plain(unit === "deg" ? shown + "°" : T.degToRadStr(shown)), "uc-label uc-label-rad");
      }
      if (opts.showCoords) {
        const cx = px(d, R + 72), cy = py(d, R + 60);
        htmlLabel(g, cx, cy, coordHtml(d, false), "uc-coord"); // stacked fractions, like the rest of the app
      }
      el("circle", { cx: px(d), cy: py(d), r: 3, class: "uc-dot" }, g);
      if (opts.onSelect) {
        // Generous invisible hit target
        const hit = el("circle", { cx: px(d, R + 8), cy: py(d, R + 8), r: 17, class: "uc-hit", tabindex: 0, role: "button", "aria-label": d + " degrees" }, g);
        const fire = () => opts.onSelect(d);
        hit.addEventListener("click", fire);
        hit.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fire(); } });
      }
    });

    // Coordinates of the selected point, on top
    if (hasSel && !opts.showCoords) {
      // Along the radius at 46% length, nudged sideways so it sits inside the circle, off the line
      const th = T.rad(selNorm + 90);
      const x = px(selNorm, 46) + 13 * Math.cos(th);
      const y = py(selNorm, 46) - 13 * Math.sin(th);
      // shown in an oval (the span's own border) with some breathing room
      htmlLabel(svg, x, y, coordHtml(selNorm, false), "uc-sel-coord");
    }

    return svg;
  }

  window.UnitCircle = { render, coordText };
})();
