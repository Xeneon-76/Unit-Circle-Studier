/* Study section: reference tables and the interactive unit circle. */
(function () {
  "use strict";
  const T = window.Trig;
  const { fmt, esc } = T;

  function trigTableHtml() {
    let h = '<table class="trig-table"><thead><tr><th>Degrees</th><th>Radians</th>';
    T.FUNCS.forEach((f) => (h += "<th>" + f + " θ</th>"));
    h += "</tr></thead><tbody>";
    T.ANGLES.forEach((d) => {
      const quad = d % 90 === 0 ? "axis" : "q" + (Math.floor(d / 90) + 1);
      h += '<tr class="' + quad + '"><td class="ang">' + d + "°</td><td class=\"ang\">" + fmt(T.degToRadStr(d)) + "</td>";
      T.FUNCS.forEach((f) => (h += "<td>" + fmt(T.exact(f, d)) + "</td>"));
      h += "</tr>";
    });
    return h + "</tbody></table>";
  }

  function arcTablesHtml() {
    return T.ARC_FUNCS.map((af) => {
      let h = '<div class="card arc-card"><h3>' + af + ' x</h3><p class="muted small-text">Range: ' +
        esc(T.ARC_RANGE_TEXT[af]) + '</p><table class="trig-table compact"><thead><tr><th>x</th><th>' +
        af + " x</th><th>Degrees</th></tr></thead><tbody>";
      T.ARC_TABLE[af].forEach((r) => {
        h += "<tr><td>" + fmt(r.input) + "</td><td>" + fmt(T.degToRadStr(r.deg)) + "</td><td>" + r.deg + "°</td></tr>";
      });
      return h + "</tbody></table></div>";
    }).join("");
  }

  const state = { selected: null, unit: "both", showCoords: false };

  function quadrantName(d) {
    if (d % 90 === 0) return "On an axis";
    return "Quadrant " + ["I", "II", "III", "IV"][Math.floor(d / 90)];
  }

  function refAngle(d) {
    const r = d % 180;
    return Math.min(r, 180 - r);
  }

  function infoHtml(d) {
    let h = '<div class="info-head"><div class="info-angle">' + fmt(T.degToRadStr(d)) +
      '<span class="muted"> = ' + d + "°</span></div>" +
      '<div class="muted small-text">' + quadrantName(d) +
      (d % 90 ? " · reference angle " + refAngle(d) + "° (" + T.degToRadStr(refAngle(d)) + ")" : "") + "</div>" +
      '<div class="info-point">Point: (' + fmt(T.exact("cos", d)) + ", " + fmt(T.exact("sin", d)) + ")</div></div>";
    h += '<div class="fn-grid">';
    T.FUNCS.forEach((f) => {
      h += '<div class="fn-cell"><div class="fn-name">' + f + "(" + T.degToRadStr(d) + ')</div><div class="fn-val">' +
        fmt(T.exact(f, d)) + "</div></div>";
    });
    h += "</div>";
    h += '<p class="muted small-text">cos = x, sin = y, tan = y/x, csc = 1/y, sec = 1/x, cot = x/y</p>';
    return h;
  }

  function drawCircle() {
    const host = document.getElementById("study-circle");
    UnitCircle.render(host, {
      selected: state.selected,
      unit: state.unit,
      showCoords: state.showCoords,
      onSelect: (d) => {
        state.selected = d;
        const info = document.getElementById("circle-info");
        info.innerHTML = infoHtml(d);
        info.classList.remove("hidden");
        document.getElementById("circle-layout").classList.remove("solo");
        drawCircle();
      },
    });
  }

  function init() {
    document.getElementById("trig-table-wrap").innerHTML = trigTableHtml();
    document.getElementById("arc-table-wrap").innerHTML = arcTablesHtml();

    document.querySelectorAll("#table-kind .seg-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const dir = App.setSeg("#table-kind", b);
        const arc = b.dataset.kind === "arc";
        document.getElementById("trig-table-wrap").classList.toggle("hidden", arc);
        document.getElementById("arc-table-wrap").classList.toggle("hidden", !arc);
        App.swipe(document.getElementById(arc ? "arc-table-wrap" : "trig-table-wrap"), dir);
      })
    );

    document.querySelectorAll("#circle-units .seg-btn").forEach((b) =>
      b.addEventListener("click", () => {
        App.setSeg("#circle-units", b);
        state.unit = b.dataset.unit;
        drawCircle();
      })
    );
    document.getElementById("show-coords").addEventListener("change", (e) => {
      state.showCoords = e.target.checked;
      drawCircle();
    });

    drawCircle();
  }

  window.Study = { init };
})();
