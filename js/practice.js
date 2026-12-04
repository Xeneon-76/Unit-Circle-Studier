/* Practice section: setup, quiz rounds, fraction answer editor, timer, results. */
(function () {
  "use strict";
  const T = window.Trig;
  const { fmt, esc } = T;
  const $ = (id) => document.getElementById(id);
  const STORE_KEY = "trigstudy.settings.v1";

  const DEFAULTS = {
    mode: "regular",
    regularFns: ["sin", "cos", "tan"],
    arcFns: ["arcsin", "arccos", "arctan"],
    count: 10,
    unit: "rad",
    timerOn: false,
    timerMode: "question",
    timerSecs: 30,
    feedback: "immediate",
    coef: "none",
    regularOn: true,
    arcOn: false,
    anglesOn: false,                       // only ask the angles picked below
    angles: [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330],
    wrapOn: false,                         // also use negative angles and angles past 2π
  };

  const BASE_ANGLES = T.ANGLES.filter((a) => a < 360);
  const norm = (deg) => ((deg % 360) + 360) % 360;

  // Coefficients put in front of the function when that setting is on
  const COEFS = {
    whole: [[2, 1], [3, 1], [4, 1]],
    fraction: [[1, 2], [1, 3], [2, 3], [3, 2], [1, 4], [3, 4]],
  };

  let settings = loadSettings();
  const sliders = { count: null, timer: null };

  function loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      if (s.mode && s.regularOn === undefined) {
        s.regularOn = s.mode !== "arc";
        s.arcOn = s.mode === "arc";
      }
      delete s.mode;
      return Object.assign({}, DEFAULTS, s);
    } catch (e) {
      return Object.assign({}, DEFAULTS);
    }
  }
  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ }
  }

  const FN_MEANING = { sin: "y", cos: "x", tan: "y / x", csc: "1 / y", sec: "1 / x", cot: "x / y" };

  /* =================== Setup screen =================== */

  // The two function sets, each switched on with its own checkbox
  const SETS = {
    regular: { list: T.FUNCS, fns: "regularFns", on: "regularOn" },
    arc: { list: T.ARC_FUNCS, fns: "arcFns", on: "arcOn" },
  };

  function setFns(kind, list) {
    settings[SETS[kind].fns] = SETS[kind].list.filter((f) => list.includes(f));
    saveSettings();
  }

  function renderChips() {
    Object.keys(SETS).forEach((kind) => {
      const set = SETS[kind];
      const sel = settings[set.fns];
      const row = $(kind + "-chips");
      row.innerHTML = set.list.map((f) =>
        '<button class="chip' + (sel.includes(f) ? " on" : "") + '" data-fn="' + f + '" aria-pressed="' + sel.includes(f) + '">' + f + "</button>"
      ).join("");
      row.querySelectorAll(".chip").forEach((c) =>
        c.addEventListener("click", () => {
          const cur = settings[set.fns].slice();
          const i = cur.indexOf(c.dataset.fn);
          if (i >= 0) cur.splice(i, 1); else cur.push(c.dataset.fn);
          setFns(kind, cur);
          renderChips();
        })
      );
      $(kind + "-on").checked = settings[set.on];
      $(kind + "-opts").classList.toggle("disabled", !settings[set.on]);
    });
    $("fn-error").textContent = "";
  }

  function renderAngleChips() {
    const row = $("angle-chips");
    const sel = settings.angles;
    row.innerHTML = BASE_ANGLES.map((d) => {
      const label = settings.unit === "deg" ? T.plain(d + "°") : T.plain(T.degToRadStr(d));
      return '<button class="chip' + (sel.includes(d) ? " on" : "") + '" data-deg="' + d + '" aria-pressed="' + sel.includes(d) + '">' + label + "</button>";
    }).join("");
    row.querySelectorAll(".chip").forEach((c) =>
      c.addEventListener("click", () => {
        const d = +c.dataset.deg;
        const cur = settings.angles.includes(d) ? settings.angles.filter((a) => a !== d) : settings.angles.concat(d);
        setAngles(cur);
      })
    );
    $("angles-on").checked = settings.anglesOn;
    $("angles-opts").classList.toggle("disabled", !settings.anglesOn);
  }

  function setAngles(list) {
    settings.angles = BASE_ANGLES.filter((d) => list.includes(d));
    saveSettings();
    renderAngleChips();
    $("fn-error").textContent = "";
  }

  /** Angles that questions may use (all of them unless "Choose angles" is on). */
  function activeAngles() {
    return settings.anglesOn ? settings.angles.slice() : BASE_ANGLES.slice();
  }

  /** Functions that will be asked: the selected ones from each switched-on set. */
  function activeSets() {
    return {
      regular: settings.regularOn ? settings.regularFns.slice() : [],
      arc: settings.arcOn ? settings.arcFns.slice() : [],
    };
  }

  function syncSetupUI() {
    App.setSeg("#unit-seg", document.querySelector('#unit-seg [data-unit="' + settings.unit + '"]'));
    App.setSeg("#timer-mode-seg", document.querySelector('#timer-mode-seg [data-tmode="' + settings.timerMode + '"]'));
    App.setSeg("#coef-seg", document.querySelector('#coef-seg [data-coef="' + settings.coef + '"]'));
    App.setSeg("#feedback-seg", document.querySelector('#feedback-seg [data-fb="' + settings.feedback + '"]'));
    if (sliders.count) sliders.count.setValue(settings.count);
    $("timer-on").checked = settings.timerOn;
    $("timer-opts").classList.toggle("disabled", !settings.timerOn);
    if (sliders.timer) sliders.timer.setValue(settings.timerSecs);
    $("wrap-on").checked = settings.wrapOn;
    renderChips();
    renderAngleChips();
  }

  function bindSeg(groupSel, attr, key) {
    const btns = [...document.querySelectorAll(groupSel + " .seg-btn")];
    btns.forEach((b) =>
      b.addEventListener("click", () => {
        settings[key] = b.dataset[attr];
        saveSettings();
        syncSetupUI();
      })
    );
  }

  function clampInt(v, lo, hi, dflt) {
    v = parseInt(v, 10);
    if (isNaN(v)) return dflt;
    return Math.max(lo, Math.min(hi, v));
  }

  /* =================== Question generation =================== */

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickUnit() {
    if (settings.unit === "mixed") return Math.random() < 0.5 ? "rad" : "deg";
    return settings.unit;
  }

  function pickCoef(spec, unit) {
    const list = COEFS[settings.coef];
    if (!list) return null;
    // an arc answer in degrees must stay a whole number of degrees
    const ok = spec.kind === "arc" && unit === "deg" ? list.filter(([n, m]) => (spec.deg * n) % m === 0) : list;
    const pick = ok.length ? ok : list.filter(([, m]) => m === 1);
    return pick.length ? pick[Math.floor(Math.random() * pick.length)] : null;
  }

  function makeQuestion(spec) {
    const unit = spec.unit || pickUnit();
    const coef = spec.coef !== undefined ? spec.coef : pickCoef(spec, unit);
    const [n, m] = coef || [1, 1];
    if (spec.kind === "regular") {
      const base = T.evalFunc(spec.fn, spec.deg);
      return {
        kind: "regular", fn: spec.fn, deg: spec.deg, unit, coef,
        baseStr: T.exact(spec.fn, spec.deg),
        answerVal: base === null ? null : (base * n) / m,
        answerStr: T.mulExact(T.exact(spec.fn, spec.deg), n, m),
      };
    }
    return {
      kind: "arc", fn: spec.fn, deg: spec.deg, input: spec.input, unit, coef,
      baseStr: T.angleStr(spec.deg, unit),
      answerVal: ((unit === "deg" ? spec.deg : T.rad(spec.deg)) * n) / m,
      answerStr: unit === "deg" ? (spec.deg * n) / m + "°" : T.piFracStr(spec.deg * n, 180 * m),
    };
  }

  /** Every question the chosen functions and angles allow. Arc questions are kept when
   *  the angle they evaluate to (e.g. −π/3, the same spot as 5π/3) is one of the angles. */
  function buildPool(sets, angles) {
    const pool = [];
    sets.regular.forEach((fn) =>
      angles.forEach((deg) => pool.push({ kind: "regular", fn, deg })));
    sets.arc.forEach((fn) =>
      T.ARC_TABLE[fn].filter((r) => angles.includes(norm(r.deg)))
        .forEach((r) => pool.push({ kind: "arc", fn, deg: r.deg, input: r.input })));
    return pool;
  }

  /** A coterminal version of an angle: sometimes as is, otherwise ±1 or ±2 full turns. */
  function wrapAngle(deg) {
    const r = Math.random();
    if (r < 0.2) return deg;
    if (r < 0.5) return deg + 360;
    if (r < 0.8) return deg - 360;
    if (r < 0.9) return deg + 720;
    return deg - 720;
  }

  const specKey = (s) => s.kind + s.fn + s.deg + (s.input || "");

  function buildRound(sets, count, opts) {
    const pool = buildPool(sets, opts.angles);
    const out = [];
    let bag = [];
    while (out.length < count) {
      if (!bag.length) bag = shuffle(pool.slice());
      let next = bag.pop();
      // avoid the same question twice in a row when the pool allows it
      if (out.length && pool.length > 1 && specKey(next) === specKey(out[out.length - 1])) {
        bag.unshift(next);
        next = bag.pop();
      }
      out.push(next);
    }
    // only regular questions take other turns: arc answers are always the principal angle
    return out.map((sp) => makeQuestion(opts.wrap && sp.kind === "regular" ? Object.assign({}, sp, { deg: wrapAngle(sp.deg) }) : sp));
  }

  /* =================== Rendering helpers =================== */

  function promptHtml(q) {
    const arg = q.kind === "regular"
      ? (q.unit === "deg" ? T.plain(q.deg + "°") : fmt(T.degToRadStr(q.deg)))
      : fmt(q.input);
    return coefHtml(q) + '<span class="fn">' + q.fn + '</span><span class="paren">(</span>' + arg + '<span class="paren">)</span>';
  }

  function coefHtml(q) {
    if (!q.coef) return "";
    const [n, m] = q.coef;
    return '<span class="coef">' + (m === 1 ? n : fmt(n + "/" + m)) + "</span>";
  }

  function promptPlain(q) {
    const arg = q.kind === "regular" ? T.angleStr(q.deg, q.unit) : q.input;
    return q.fn + "(" + T.plain(arg) + ")";
  }

  function userAnswerHtml(q) {
    if (!q.userText) return '<span class="muted">' + (q.timedOut ? "time ran out" : "no answer") + "</span>";
    return fmt(q.userText);
  }

  /** Keep a math expression on one line. */
  const nw = (html) => '<span class="nw">' + html + "</span>";

  /** Step-by-step explanation, one short line per step. */
  function explanation(q) {
    const d = norm(q.deg);
    const pt = nw("(" + fmt(T.exact("cos", d)) + ", " + fmt(T.exact("sin", d)) + ")");
    const angleOf = (x) => nw(fmt(T.degToRadStr(x))) + " (" + T.plain(x + "°") + ")";
    const angle = angleOf(q.deg);
    const bare = Object.assign({}, q, { coef: null });
    const lines = [];
    if (q.kind === "regular") {
      if (q.deg !== d) {
        // a negative angle or one past 2π: bring it back to one turn first
        const turns = (q.deg - d) / 360;
        lines.push(angle + " is the same position as " + angleOf(d) + ": " + (turns > 0 ? "subtract " : "add ") +
          nw(fmt(T.piFracStr(2 * Math.abs(turns), 1))) + ".");
      }
      lines.push("At " + angleOf(d) + ", the point on the circle is " + pt + ".");
      lines.push("Since " + nw(q.fn + " = " + FN_MEANING[q.fn]) + ", " + nw(promptHtml(bare) + " = " + fmt(q.baseStr)) + ".");
    } else {
      const base = q.fn.slice(3);
      lines.push(nw(q.fn) + " gives the angle y with " + nw(esc(T.ARC_RANGE_TEXT[q.fn])) + " whose " + base + " is " + nw(fmt(q.input)) + ".");
      lines.push("That angle is " + angle + ", at the point " + pt + ".");
    }
    if (q.coef) {
      const [n, m] = q.coef;
      const c = m === 1 ? String(n) : fmt(n + "/" + m);
      lines.push("Multiply by the coefficient: " + nw(c + " × " + fmt(q.baseStr) + " = " + fmt(q.answerStr)) + ".");
    }
    return lines.map((l) => '<span class="ex-line">' + l + "</span>").join("");
  }

  function answerLine(q) {
    let s = fmt(q.answerStr);
    if (q.kind === "arc") {
      // the same answer in the other unit, after any coefficient
      const [n, m] = q.coef || [1, 1];
      const other = q.unit === "deg" ? fmt(T.piFracStr(q.deg * n, 180 * m)) : T.plain(+((q.deg * n) / m).toFixed(2) + "°");
      s += ' <span class="muted">(' + other + ")</span>";
    }
    return s;
  }

  function showOnCircle(q, okLabel, onClose) {
    App.openCircleModal({
      title: promptHtml(q) + ' <span class="eq-sm">=</span> ' + fmt(q.answerStr),
      answer:
        '<div class="ans-rows">' +
        '<div><span class="lbl">Correct answer:</span> ' + answerLine(q) + "</div>" +
        '<div><span class="lbl">Your answer:</span> ' + userAnswerHtml(q) + "</div></div>" +
        '<div class="explain">' + explanation(q) + "</div>",
      deg: q.deg,
      okLabel,
      onClose,
    });
  }

  /* =================== Fraction answer editor =================== */

  const ed = {
    num: null, den: null, bar: null, last: null,
    hasFrac() { return !this.den.classList.contains("hidden"); },
    showFrac(focus = true) {
      this.den.classList.remove("hidden");
      this.bar.classList.remove("hidden");
      $("frac-editor").classList.add("is-frac");
      if (focus) { this.den.focus(); this.last = this.den; }
      this.resize();
    },
    hideFrac() {
      this.den.value = "";
      this.den.classList.add("hidden");
      this.bar.classList.add("hidden");
      $("frac-editor").classList.remove("is-frac");
      this.num.focus();
      const n = this.num.value.length;
      this.num.setSelectionRange(n, n);
      this.last = this.num;
      this.resize();
    },
    clear() {
      this.num.value = "";
      this.hideFrac();
      $("ans-error").textContent = "";
    },
    text() {
      const n = T.plain(this.num.value.trim()).replace(/^−/, "-");
      const d = this.hasFrac() ? this.den.value.trim() : "";
      return d ? n + "/" + d : n;
    },
    resize() {
      const len = Math.max(this.num.value.length, this.hasFrac() ? this.den.value.length : 0);
      const w = Math.max(3, len + 1.5) + "ch";
      this.num.style.width = w;
      this.den.style.width = w;
      this.bar.style.width = w;
    },
    insert(s) {
      const inp = this.last && !this.last.classList.contains("hidden") ? this.last : this.num;
      if (/[a-z]/i.test(inp.value) && inp.value.toLowerCase().startsWith("und")) inp.value = "";
      const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? inp.value.length;
      inp.value = inp.value.slice(0, a) + s + inp.value.slice(b);
      inp.focus();
      inp.setSelectionRange(a + s.length, a + s.length);
      this.last = inp;
      this.resize();
    },
    makeFraction() {
      if (this.hasFrac()) { this.den.focus(); this.last = this.den; return; }
      const v = this.num.value;
      const a = this.num.selectionStart ?? v.length;
      // text after the caret becomes the denominator
      this.num.value = v.slice(0, a);
      this.den.value = v.slice(a);
      this.showFrac();
      this.den.setSelectionRange(0, 0);
    },
  };

  /** Replace typed shortcuts ("pi", "sqrt", "r") with symbols, keeping the caret in place. */
  function autoSymbols(inp) {
    const before = inp.value;
    const caret = inp.selectionStart;
    const rules = [[/sqrt/gi, "√"], [/pi/gi, "π"], [/[−–—]/g, "-"]];
    let head = before.slice(0, caret), tail = before.slice(caret);
    rules.forEach(([re, rep]) => { head = head.replace(re, rep); tail = tail.replace(re, rep); });
    if (head + tail !== before) {
      inp.value = head + tail;
      inp.setSelectionRange(head.length, head.length);
    }
  }

  function initEditor() {
    ed.num = $("ans-num");
    ed.den = $("ans-den");
    ed.bar = $("frac-bar");
    ed.last = ed.num;

    [ed.num, ed.den].forEach((inp) => {
      inp.addEventListener("focus", () => (ed.last = inp));
      inp.addEventListener("input", () => {
        if (inp.value.includes("/")) {
          // pasted or typed slash (e.g. via IME): split into a fraction
          const i = inp.value.indexOf("/");
          if (inp === ed.num && !ed.hasFrac()) {
            const rest = inp.value.slice(i + 1);
            inp.value = inp.value.slice(0, i);
            ed.den.value = rest.replace(/\//g, "");
            ed.showFrac();
          } else {
            inp.value = inp.value.replace(/\//g, "");
          }
        }
        autoSymbols(inp);
        $("ans-error").textContent = "";
        ed.resize();
      });
    });

    ed.num.addEventListener("keydown", (e) => {
      if (e.key === "/") { e.preventDefault(); ed.makeFraction(); }
      else if (e.key === "ArrowDown" && ed.hasFrac()) { e.preventDefault(); ed.den.focus(); }
      else if (e.key === "Enter") { e.preventDefault(); onEnter(); }
    });
    ed.den.addEventListener("keydown", (e) => {
      const atStart = ed.den.selectionStart === 0 && ed.den.selectionEnd === 0;
      if (e.key === "/") { e.preventDefault(); }
      else if (e.key === "Backspace" && atStart) {
        e.preventDefault();
        if (!ed.den.value) ed.hideFrac();
        else { ed.num.focus(); const n = ed.num.value.length; ed.num.setSelectionRange(n, n); }
      }
      else if (e.key === "ArrowUp") { e.preventDefault(); ed.num.focus(); }
      else if (e.key === "Enter") { e.preventDefault(); onEnter(); }
    });

    $("keypad").addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) e.preventDefault(); // keep focus/caret in the input
    });
    $("keypad").querySelectorAll("button").forEach((b) =>
      b.addEventListener("click", () => {
        if (quiz.locked) return;
        const act = b.dataset.act;
        if (b.dataset.ins) ed.insert(b.dataset.ins);
        else if (act === "frac") ed.makeFraction();
        else if (act === "undef") { ed.clear(); ed.num.value = "undefined"; ed.resize(); ed.num.focus(); }
        else if (act === "clear") ed.clear();
      })
    );
  }

  /* =================== Timer =================== */

  const timer = {
    total: 0, remaining: 0, running: false, lastTick: 0, handle: null, onExpire: null,
    start(secs, onExpire) {
      this.stop();
      this.total = this.remaining = secs * 1000;
      this.onExpire = onExpire;
      this.resume();
    },
    resume() {
      if (this.running || this.remaining <= 0) return;
      this.running = true;
      this.lastTick = performance.now();
      this.handle = setInterval(() => this.tick(), 100);
      this.draw();
    },
    pause() {
      if (!this.running) return;
      this.tick();
      this.running = false;
      clearInterval(this.handle);
    },
    stop() {
      this.running = false;
      clearInterval(this.handle);
      this.handle = null;
    },
    tick() {
      const now = performance.now();
      this.remaining -= now - this.lastTick;
      this.lastTick = now;
      this.draw();
      if (this.remaining <= 0 && this.running) {
        this.stop();
        this.remaining = 0;
        if (this.onExpire) this.onExpire();
      }
    },
    draw() {
      const s = Math.max(0, Math.ceil(this.remaining / 1000));
      const m = Math.floor(s / 60);
      $("q-timer").textContent = "⏱ " + m + ":" + String(s % 60).padStart(2, "0");
      $("q-timer").classList.toggle("low", this.remaining <= Math.min(5000, this.total * 0.2));
      $("timer-fill").style.width = (this.total ? (100 * Math.max(0, this.remaining)) / this.total : 0) + "%";
    },
  };

  /* =================== Quiz flow =================== */

  const quiz = {
    questions: [], idx: 0, startedAt: 0, locked: false, advanceTimer: null,
    mode: "regular", fns: [], feedback: "immediate", timerOn: false, timerMode: "question", timerSecs: 30,
  };

  function showScreen(name) {
    document.querySelectorAll("#practice .pscreen").forEach((s) => s.classList.toggle("active", s.id === "practice-" + name));
  }

  function startRound(questions) {
    Object.assign(quiz, {
      questions, idx: 0, startedAt: Date.now(), locked: false,
      feedback: settings.feedback, timerOn: settings.timerOn, timerMode: settings.timerMode, timerSecs: settings.timerSecs,
    });
    showScreen("quiz");
    const t = quiz.timerOn;
    $("q-timer").classList.toggle("hidden", !t);
    $("timer-bar").classList.remove("hidden");
    $("timer-fill").style.width = t ? "100%" : "0%";
    timer.stop();
    if (t && quiz.timerMode === "round") timer.start(quiz.timerSecs, onRoundExpire);
    showQuestion();
  }

  function current() { return quiz.questions[quiz.idx]; }

  function updateTopbar() {
    $("q-progress").textContent = "Question " + (quiz.idx + 1) + " / " + quiz.questions.length;
    if (!quiz.timerOn) {
      const done = quiz.questions.filter((q) => q.done).length;
      $("timer-fill").style.width = (100 * done) / quiz.questions.length + "%";
    }
  }

  function showQuestion() {
    const q = current();
    quiz.locked = false;
    $("q-prompt").innerHTML = promptHtml(q);
    // arc answers still need to say which unit is expected
    $("q-sub").textContent = q.kind === "arc" ? "Give the angle in " + (q.unit === "deg" ? "degrees" : "radians") + "." : "";
    $("deg-key").classList.toggle("hidden", !(q.kind === "arc" && q.unit === "deg"));
    $("feedback").className = "feedback hidden";
    $("feedback").innerHTML = "";
    $("submit-btn").textContent = "Check";
    $("answer-area").classList.remove("right", "wrong");
    ed.clear();
    updateTopbar();
    if (quiz.timerOn && quiz.timerMode === "question") timer.start(quiz.timerSecs, onQuestionExpire);
    else if (quiz.timerOn) timer.resume();
    setTimeout(() => ed.num.focus(), 0);
  }

  function onEnter() {
    if (App.isModalOpen()) return;
    if (quiz.locked) { if (quiz.advanceTimer) next(); return; }
    submit();
  }

  function submit() {
    if (quiz.locked) return;
    const q = current();
    const res = T.parseAnswer(ed.num.value, ed.hasFrac() ? ed.den.value : "");
    if (!res.ok) {
      $("ans-error").textContent = res.error;
      ed.num.focus();
      return;
    }
    q.userText = ed.text();
    q.userVal = res.value;
    q.correct = T.sameValue(res.value, q.answerVal);
    q.done = true;
    afterAnswer(q);
  }

  function onQuestionExpire() {
    const q = current();
    if (!q || quiz.locked) return;
    const typed = ed.text();
    q.userText = typed && typed !== "/" ? typed : "";
    q.timedOut = true;
    q.correct = false;
    q.done = true;
    afterAnswer(q);
  }

  function onRoundExpire() {
    // whatever is in the box right now still counts if it is right
    const q = current();
    if (q && !quiz.locked && !q.done) {
      const res = T.parseAnswer(ed.num.value, ed.hasFrac() ? ed.den.value : "");
      q.userText = ed.text();
      q.correct = res.ok && T.sameValue(res.value, q.answerVal);
      q.timedOut = !q.correct;
      q.done = true;
    }
    App.closeModal();
    finish("Time's up!");
  }

  function afterAnswer(q) {
    quiz.locked = true;
    if (quiz.timerOn) {
      if (quiz.timerMode === "question") timer.stop(); else timer.pause();
    }
    updateTopbar();

    if (quiz.feedback === "end") {
      next();
      return;
    }

    const fb = $("feedback");
    if (q.correct) {
      $("answer-area").classList.add("right");
      fb.className = "feedback good";
      fb.innerHTML = '<span class="fb-check">✓</span> Correct! <strong>' + answerLine(q) + "</strong>" +
        ' <button class="link-btn" id="fb-circle">Show on unit circle</button>';
      $("submit-btn").textContent = isLast() ? "See results" : "Next";
      quiz.advanceTimer = true; // wait for Next / Enter
      $("fb-circle").addEventListener("click", () => showOnCircle(q, isLast() ? "See results" : "Next question", next));
    } else {
      $("answer-area").classList.add("wrong");
      fb.className = "feedback bad";
      fb.innerHTML = (q.timedOut ? "⏱ Time's up. " : "✗ Not quite. ") +
        "The answer is <strong>" + answerLine(q) + "</strong>" +
        ' <button class="link-btn" id="fb-circle">Show on unit circle</button>';
      $("submit-btn").textContent = "Next";
      quiz.advanceTimer = true;
      const open = () => showOnCircle(q, isLast() ? "See results" : "Next question", next);
      $("fb-circle").addEventListener("click", open);
      open();
    }
  }

  function isLast() { return quiz.idx >= quiz.questions.length - 1; }

  function next() {
    if (quiz.advanceTimer && quiz.advanceTimer !== true) clearTimeout(quiz.advanceTimer);
    quiz.advanceTimer = null;
    if (!$("practice-quiz").classList.contains("active")) return;
    if (isLast()) { finish(); return; }
    quiz.idx++;
    showQuestion();
  }

  function finish(reason) {
    timer.stop();
    if (quiz.advanceTimer && quiz.advanceTimer !== true) clearTimeout(quiz.advanceTimer);
    quiz.advanceTimer = null;
    quiz.locked = true;
    renderResults(reason);
    showScreen("results");
  }

  /* =================== Results =================== */

  function renderResults(reason) {
    const qs = quiz.questions;
    const answered = qs.filter((q) => q.done);
    const correct = qs.filter((q) => q.correct).length;
    const pct = qs.length ? Math.round((100 * correct) / qs.length) : 0;
    const secs = Math.round((Date.now() - quiz.startedAt) / 1000);
    $("res-title").textContent = reason || (pct === 100 ? "Perfect round!" : "Round complete");
    $("res-sub").textContent = correct + " of " + qs.length + " correct" +
      (answered.length < qs.length ? " · " + (qs.length - answered.length) + " not reached" : "") +
      " · " + Math.floor(secs / 60) + "m " + (secs % 60) + "s";
    const ring = $("res-score");
    ring.textContent = pct + "%";
    ring.style.setProperty("--pct", pct);
    ring.className = "score-ring " + (pct >= 80 ? "good" : pct >= 50 ? "ok" : "bad");

    $("missed-btn").disabled = !qs.some((q) => !q.correct);

    $("res-list").innerHTML = qs.map((q, i) => {
      const status = !q.done ? "skip" : q.correct ? "right" : "wrong";
      const icon = { right: "✓", wrong: "✗", skip: "–" }[status];
      return '<div class="res-row ' + status + '">' +
        '<span class="res-icon">' + icon + "</span>" +
        '<span class="res-q">' + promptHtml(q) + "</span>" +
        '<span class="res-a"><span class="lbl">You:</span> ' + (q.done ? userAnswerHtml(q) : '<span class="muted">not reached</span>') + "</span>" +
        '<span class="res-a"><span class="lbl">Answer:</span> ' + answerLine(q) + "</span>" +
        '<button class="link-btn res-circle" data-i="' + i + '">Unit circle</button></div>';
    }).join("");
    $("res-list").querySelectorAll(".res-circle").forEach((b) =>
      b.addEventListener("click", () => showOnCircle(qs[+b.dataset.i], "Close"))
    );
  }

  function freshCopy(q) { return makeQuestion({ kind: q.kind, fn: q.fn, deg: q.deg, input: q.input, unit: q.unit, coef: q.coef }); }

  /* =================== Init =================== */

  function startFromSettings() {
    const sets = activeSets();
    if (!settings.regularOn && !settings.arcOn) {
      $("fn-error").textContent = "Turn on regular or arc functions.";
      return;
    }
    if (!sets.regular.length && !sets.arc.length) {
      $("fn-error").textContent = "Pick at least one function.";
      return;
    }
    const angles = activeAngles();
    if (!angles.length) {
      $("fn-error").textContent = "Pick at least one angle.";
      return;
    }
    const opts = { angles, wrap: settings.wrapOn };
    if (!buildPool(sets, angles).length) {
      $("fn-error").textContent = "None of the chosen functions give those angles. Pick more angles.";
      return;
    }
    quiz.sets = sets;
    quiz.opts = opts;
    startRound(buildRound(sets, settings.count, opts));
  }

  function init() {
    initEditor();
    bindSeg("#unit-seg", "unit", "unit");
    bindSeg("#timer-mode-seg", "tmode", "timerMode");
    bindSeg("#feedback-seg", "fb", "feedback");
    bindSeg("#coef-seg", "coef", "coef");

    document.querySelectorAll("[data-all]").forEach((b) =>
      b.addEventListener("click", () => { setFns(b.dataset.all, SETS[b.dataset.all].list); renderChips(); }));
    document.querySelectorAll("[data-none]").forEach((b) =>
      b.addEventListener("click", () => { setFns(b.dataset.none, []); renderChips(); }));
    Object.keys(SETS).forEach((kind) =>
      $(kind + "-on").addEventListener("change", (e) => { settings[SETS[kind].on] = e.target.checked; saveSettings(); renderChips(); }));

    sliders.count = new MomentumSlider($("q-count-slider"), {
      min: 1, max: 60, step: 1, editMin: 1, editMax: 200, value: settings.count, label: "Number of questions",
      ticks: { minor: 1, mid: 5, major: 10, label: (v) => v },
      onChange: (v) => { settings.count = clampInt(v, 1, 200, DEFAULTS.count); saveSettings(); },
    });

    sliders.timer = new MomentumSlider($("timer-slider"), {
      min: 5, max: 600, step: 5, editMin: 1, editMax: 3600, value: settings.timerSecs, label: "Time limit",
      ticks: { minor: 10, mid: 30, major: 60, label: (v) => v / 60 + " min" },
      parts: [
        { digits: 2, pad: "0", suffix: "min", speedScale: 1 / 60,
          get: (v) => Math.floor(v / 60), compose: (v, n) => n * 60 + (v % 60) },
        { digits: 2, pad: "0", suffix: "sec",
          get: (v) => v % 60, compose: (v, n) => Math.floor(v / 60) * 60 + Math.min(59, n) },
      ],
      onChange: (v) => { settings.timerSecs = clampInt(v, 1, 3600, DEFAULTS.timerSecs); saveSettings(); },
    });
    $("timer-on").addEventListener("change", (e) => { settings.timerOn = e.target.checked; saveSettings(); syncSetupUI(); });
    $("angles-on").addEventListener("change", (e) => { settings.anglesOn = e.target.checked; saveSettings(); renderAngleChips(); $("fn-error").textContent = ""; });
    $("angles-all").addEventListener("click", () => setAngles(BASE_ANGLES));
    $("angles-none").addEventListener("click", () => setAngles([]));
    $("wrap-on").addEventListener("change", (e) => { settings.wrapOn = e.target.checked; saveSettings(); });

    $("start-btn").addEventListener("click", startFromSettings);
    $("submit-btn").addEventListener("click", () => (quiz.locked ? next() : submit()));
    $("quit-btn").addEventListener("click", () => finish("Practice ended early"));

    $("again-btn").addEventListener("click", () => startRound(buildRound(quiz.sets, quiz.questions.length, quiz.opts)));
    $("missed-btn").addEventListener("click", () => {
      const missed = quiz.questions.filter((q) => !q.correct).map(freshCopy);
      if (missed.length) startRound(shuffle(missed));
    });
    $("setup-btn").addEventListener("click", () => showScreen("setup"));

    syncSetupUI();
  }

  window.Practice = { init };
})();
