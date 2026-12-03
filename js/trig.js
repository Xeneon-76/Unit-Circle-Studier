/* Core trig data, exact-value formatting, and answer parsing. */
(function () {
  "use strict";

  const ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360];
  const FUNCS = ["sin", "cos", "tan", "csc", "sec", "cot"];
  const ARC_FUNCS = ["arcsin", "arccos", "arctan", "arccsc", "arcsec", "arccot"];
  const UNDEF = "undefined";
  const EPS = 1e-9;

  // Exact magnitudes that can appear on the unit circle, in display form.
  const MAGNITUDES = [
    ["0", 0],
    ["1/2", 0.5],
    ["√2/2", Math.SQRT2 / 2],
    ["√3/2", Math.sqrt(3) / 2],
    ["1", 1],
    ["√3/3", Math.sqrt(3) / 3],
    ["√3", Math.sqrt(3)],
    ["2", 2],
    ["√2", Math.SQRT2],
    ["2√3/3", (2 * Math.sqrt(3)) / 3],
  ];

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) [a, b] = [b, a % b];
    return a || 1;
  }

  const rad = (deg) => (deg * Math.PI) / 180;

  /** Degrees → radian string in terms of π, e.g. 150 → "5π/6". */
  function degToRadStr(deg) {
    if (deg === 0) return "0";
    const sign = deg < 0 ? "-" : "";
    const d = Math.abs(deg);
    const g = gcd(d, 180);
    const num = d / g, den = 180 / g;
    const top = (num === 1 ? "" : num) + "π";
    return sign + (den === 1 ? top : top + "/" + den);
  }

  function degStr(deg) { return deg + "°"; }

  /** (num/den)·π as a string, e.g. (5, 12) → "5π/12". */
  function piFracStr(num, den) {
    if (num === 0) return "0";
    const sign = num * den < 0 ? "-" : "";
    num = Math.abs(num); den = Math.abs(den);
    const g = gcd(num, den);
    num /= g; den /= g;
    const top = (num === 1 ? "" : num) + "π";
    return sign + (den === 1 ? top : top + "/" + den);
  }

  /**
   * Multiply an exact value string like "-2√3/3" by the fraction n/m, keeping it exact.
   * Handles the forms this app produces: [−][a][√r][/d], plus "undefined".
   */
  function mulExact(str, n, m) {
    if (str === UNDEF) return UNDEF;
    const mt = /^(-)?(\d+)?(?:√(\d+))?(?:\/(\d+))?$/.exec(str);
    if (!mt || (mt[2] === undefined && mt[3] === undefined)) throw new Error("can't scale " + str);
    const neg = !!mt[1] !== n * m < 0;
    let a = mt[2] !== undefined ? +mt[2] : 1;
    const r = mt[3] !== undefined ? +mt[3] : 1;
    let d = mt[4] !== undefined ? +mt[4] : 1;
    if (a === 0) return "0";
    a *= Math.abs(n); d *= Math.abs(m);
    const g = gcd(a, d);
    a /= g; d /= g;
    const body = (r > 1 ? (a === 1 ? "" : a) + "√" + r : String(a)) + (d === 1 ? "" : "/" + d);
    return (neg ? "-" : "") + body;
  }

  function angleStr(deg, unit) { return unit === "deg" ? degStr(deg) : degToRadStr(deg); }

  /** Numeric value of a trig function at an angle in degrees (null = undefined). */
  function evalFunc(fn, deg) {
    const t = rad(deg);
    let s = Math.sin(t), c = Math.cos(t);
    if (Math.abs(s) < EPS) s = 0;
    if (Math.abs(c) < EPS) c = 0;
    switch (fn) {
      case "sin": return s;
      case "cos": return c;
      case "tan": return c === 0 ? null : s / c;
      case "csc": return s === 0 ? null : 1 / s;
      case "sec": return c === 0 ? null : 1 / c;
      case "cot": return s === 0 ? null : c / s;
    }
    throw new Error("unknown function " + fn);
  }

  /** Number → exact display string (from the known magnitudes). */
  function exactStr(v) {
    if (v === null) return UNDEF;
    const m = MAGNITUDES.find(([, n]) => Math.abs(Math.abs(v) - n) < 1e-7);
    if (!m) return String(+v.toFixed(4));
    if (m[0] === "0") return "0";
    return (v < 0 ? "-" : "") + m[0];
  }

  /** Exact string for fn at angle. */
  function exact(fn, deg) { return exactStr(evalFunc(fn, deg)); }

  /* ---------- Inverse (arc) functions ---------- */

  // Principal-value ranges, expressed in degrees over the candidate angles.
  const ARC_RANGE = {
    arcsin: (d) => d >= -90 && d <= 90,
    arccos: (d) => d >= 0 && d <= 180,
    arctan: (d) => d > -90 && d < 90,
    arccsc: (d) => d >= -90 && d <= 90 && d !== 0,
    arcsec: (d) => d >= 0 && d <= 180 && d !== 90,
    arccot: (d) => d > 0 && d < 180,
  };
  // Principal ranges written as inequalities on the output angle y
  const ARC_RANGE_TEXT = {
    arcsin: "−π/2 ≤ y ≤ π/2",
    arccos: "0 ≤ y ≤ π",
    arctan: "−π/2 < y < π/2",
    arccsc: "−π/2 ≤ y ≤ π/2, y ≠ 0",
    arcsec: "0 ≤ y ≤ π, y ≠ π/2",
    arccot: "0 < y < π",
  };
  const CANDIDATES = [-90, -60, -45, -30, 0, 30, 45, 60, 90, 120, 135, 150, 180];

  /** For each arc function: list of { input (exact string), value (number), deg (output angle) }. */
  const ARC_TABLE = {};
  ARC_FUNCS.forEach((af) => {
    const base = af.slice(3);
    const rows = [];
    CANDIDATES.forEach((d) => {
      if (!ARC_RANGE[af](d)) return;
      const v = evalFunc(base, d);
      if (v === null) return;
      if (rows.some((r) => Math.abs(r.value - v) < 1e-7)) return;
      rows.push({ input: exactStr(v), value: v, deg: d });
    });
    rows.sort((a, b) => a.value - b.value);
    ARC_TABLE[af] = rows;
  });

  /* ---------- HTML formatting ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  /** Render "2√3" style text with overlined radicands. */
  // A drawn radical sign whose top joins the bar over the number (a font's √ glyph rarely lines up)
  const RAD_SIGN = '<svg class="rad-sign" viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="M0.5 62 L2.6 55 L5.6 97 L10 2.5"/></svg><span class="sr-only">√</span>';

  function radicalHtml(s) {
    return esc(s).replace(/√(\(([^)]*)\)|[0-9a-zA-Zπ.]+)/g, (_, whole, inner) =>
      '<span class="rad">' + RAD_SIGN + '<span class="radicand">' + (inner !== undefined ? inner : whole) + "</span></span>");
  }

  /** Render an exact string like "-2√3/3" or "5π/6" as HTML with a stacked fraction. */
  function fmt(s) {
    s = String(s);
    if (s === UNDEF) return '<span class="undef">undefined</span>';
    let sign = "";
    if (s.startsWith("-")) { sign = "−"; s = s.slice(1); }
    const slash = s.indexOf("/");
    if (slash < 0) return '<span class="mathv">' + sign + radicalHtml(s) + "</span>";
    const num = s.slice(0, slash), den = s.slice(slash + 1);
    return '<span class="mathv mfrac">' + sign +
      '<span class="frac"><span class="num">' + radicalHtml(num) + '</span><span class="den">' +
      radicalHtml(den) + "</span></span></span>";
  }

  /** Like fmt, but keeps a fraction on one line ("√3/2") for tight spots. */
  function fmtInline(s) {
    s = String(s);
    if (s === UNDEF) return '<span class="undef">undefined</span>';
    return '<span class="mathv">' + radicalHtml(s.replace(/^-/, "−")) + "</span>";
  }

  /** Plain-text version with a real minus sign, for headings/aria. */
  function plain(s) { return String(s).replace(/^-/, "−"); }

  /* ---------- Answer parsing ---------- */

  const UNDEF_WORDS = ["undefined", "undef", "und", "dne", "none", "∅", "n/a", "na", "infinity", "inf", "∞"];

  function isUndefinedText(s) {
    return UNDEF_WORDS.includes(s.trim().toLowerCase().replace(/\s+/g, ""));
  }

  /** Normalise typed text: "pi" → π, "sqrt" → √, unicode minus, etc. */
  function normalize(s) {
    return s
      .replace(/sqrt/gi, "√")
      .replace(/pi/gi, "π")
      .replace(/[−–—]/g, "-")
      .replace(/[×·]/g, "*")
      .replace(/÷/g, "/")
      .replace(/\s+/g, "");
  }

  function tokenize(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        const n = parseFloat(s.slice(i, j));
        if (isNaN(n)) throw new Error("bad number");
        out.push({ t: "num", v: n });
        i = j;
      } else if (c === "π") { out.push({ t: "num", v: Math.PI }); i++; }
      else if (c === "°") { i++; } // degree sign is decorative
      else if ("+-*/()√".includes(c)) { out.push({ t: c }); i++; }
      else throw new Error("unexpected '" + c + "'");
    }
    return out;
  }

  /** Safe recursive-descent evaluation supporting implicit multiplication (2√3, 5π). */
  function evaluate(text) {
    const toks = tokenize(normalize(text));
    let p = 0;
    const peek = () => toks[p];
    const startsFactor = (tk) => tk && (tk.t === "num" || tk.t === "√" || tk.t === "(");

    function expr() {
      let v = term();
      while (peek() && (peek().t === "+" || peek().t === "-")) {
        const op = toks[p++].t;
        const r = term();
        v = op === "+" ? v + r : v - r;
      }
      return v;
    }
    function term() {
      let v = unary();
      for (;;) {
        const tk = peek();
        if (tk && (tk.t === "*" || tk.t === "/")) {
          p++;
          const r = unary();
          v = tk.t === "*" ? v * r : v / r;
        } else if (startsFactor(tk)) {
          v *= power();
        } else break;
      }
      return v;
    }
    function unary() {
      if (peek() && peek().t === "-") { p++; return -unary(); }
      if (peek() && peek().t === "+") { p++; return unary(); }
      return power();
    }
    function power() {
      const tk = peek();
      if (!tk) throw new Error("incomplete");
      if (tk.t === "√") { p++; return Math.sqrt(power()); }
      if (tk.t === "num") { p++; return tk.v; }
      if (tk.t === "(") {
        p++;
        const v = expr();
        if (!peek() || peek().t !== ")") throw new Error("missing )");
        p++;
        return v;
      }
      throw new Error("unexpected " + tk.t);
    }

    if (!toks.length) throw new Error("empty");
    const v = expr();
    if (p !== toks.length) throw new Error("unexpected input");
    if (!isFinite(v)) throw new Error("not finite");
    return v;
  }

  /**
   * Parse an answer given as numerator / optional denominator text.
   * Returns { ok: true, value: number|null } (null = undefined) or { ok: false, error }.
   */
  function parseAnswer(numText, denText) {
    numText = (numText || "").trim();
    denText = (denText || "").trim();
    if (!numText && !denText) return { ok: false, error: "Enter an answer" };
    if (isUndefinedText(numText) && !denText) return { ok: true, value: null };
    try {
      const n = evaluate(numText || "1");
      if (!denText) return { ok: true, value: n };
      const d = evaluate(denText);
      if (Math.abs(d) < 1e-12) return { ok: true, value: null };
      return { ok: true, value: n / d };
    } catch (e) {
      return { ok: false, error: "Couldn't read that answer (" + e.message + ")" };
    }
  }

  function sameValue(a, b) {
    if (a === null || b === null) return a === b;
    return Math.abs(a - b) < 1e-6;
  }

  window.Trig = {
    ANGLES, FUNCS, ARC_FUNCS, ARC_TABLE, ARC_RANGE_TEXT, UNDEF,
    rad, degToRadStr, degStr, angleStr, evalFunc, exact, exactStr, mulExact, piFracStr,
    fmt, fmtInline, plain, esc, parseAnswer, sameValue, evaluate,
  };
})();
