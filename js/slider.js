/* Momentum slider drawn as a number line with an orange position marker.
   Drag or flick it and it glides with friction. The value shows above it in
   rolling-digit boxes that blur while they change fast. */
(function () {
  "use strict";

  const FRICTION = 0.9915;       // velocity multiplier per millisecond while gliding
  const FLING = 0.55;            // share of the release speed carried into the glide
  const SAMPLE_MS = 90;          // pointer history used to measure the flick speed
  const DIGIT_H = 1.25;          // em height of one digit row

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** One box of rolling digits. */
  class Odometer {
    constructor(host, digits, pad) {
      this.cols = [];
      this.pad = pad;
      this.value = null;
      for (let i = 0; i < digits; i++) {
        const col = document.createElement("span");
        col.className = "odo-col";
        const strip = document.createElement("span");
        strip.className = "odo-strip";
        for (let d = 0; d <= 9; d++) {
          const s = document.createElement("span");
          s.textContent = d;
          strip.appendChild(s);
        }
        col.appendChild(strip);
        host.appendChild(col);
        this.cols.push({ col, strip, place: digits - 1 - i });
      }
    }

    /** speed: how fast this box's number is changing, in units per second. */
    set(value, speed, instant) {
      this.value = value;
      const str = String(Math.round(value)).padStart(this.cols.length, this.pad);
      const fast = speed > 25;
      this.cols.forEach(({ col, strip, place }, i) => {
        const ch = str[i];
        const lead = ch === " ";
        col.classList.toggle("lead", lead);
        const d = lead ? 0 : +ch;
        // each column turns over 10x slower than the one to its right
        const colSpeed = speed / Math.pow(10, place);
        const blur = clamp((colSpeed - 14) / 40, 0, 0.6);
        strip.style.transitionDuration = instant ? "0ms, 0ms" : fast ? "90ms, 120ms" : "320ms, 160ms";
        strip.style.transform = "translateY(" + -d * DIGIT_H + "em)";
        strip.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "none";
      });
    }
  }

  class MomentumSlider {
    /**
     * opts:
     *   min, max, step     – slider range
     *   editMin, editMax   – range allowed when typing a value
     *   label              – text shown above the line
     *   parts              – value boxes: [{ digits, pad, suffix, get(v), compose(v, typed), speedScale }]
     *   ticks              – { minor, mid, major, label(v) } spacing of number-line marks
     *   onChange(value)
     */
    constructor(host, opts) {
      this.o = Object.assign({ min: 0, max: 100, step: 1, label: "" }, opts);
      if (this.o.editMin === undefined) this.o.editMin = this.o.min;
      if (this.o.editMax === undefined) this.o.editMax = this.o.max;
      if (!this.o.parts) {
        this.o.parts = [{ digits: String(this.o.editMax).length, pad: " ", get: (v) => v, compose: (v, n) => n }];
      }
      this.value = Math.round(clamp(this.o.value ?? this.o.min, this.o.editMin, this.o.editMax));
      this.pos = clamp(this.value, this.o.min, this.o.max);   // continuous marker position
      this.vel = 0;
      this.dragging = false;
      this.raf = null;
      this.samples = [];
      this.speed = 0;
      this.lastChange = 0;
      this.idle = null;

      host.classList.add("ms");
      host.innerHTML =
        '<div class="ms-head"><span class="ms-label"></span><div class="ms-values"></div></div>' +
        '<div class="ms-track"><div class="ms-line"><div class="ms-marker" tabindex="0" role="slider"></div></div></div>';
      this.host = host;
      host.querySelector(".ms-label").textContent = this.o.label;
      this.track = host.querySelector(".ms-track");
      this.line = host.querySelector(".ms-line");
      this.marker = host.querySelector(".ms-marker");
      this.marker.setAttribute("aria-label", this.o.label || "Value");
      this.marker.setAttribute("aria-valuemin", this.o.min);
      this.marker.setAttribute("aria-valuemax", this.o.max);

      this.buildTicks();
      this.buildParts(host.querySelector(".ms-values"));
      this.showValue(true);
      this.draw();
      this.bind();
    }

    frac(v) { return (clamp(v, this.o.min, this.o.max) - this.o.min) / (this.o.max - this.o.min); }

    buildTicks() {
      const t = this.o.ticks;
      if (!t) return;
      const frag = document.createDocumentFragment();
      const start = Math.ceil(this.o.min / t.minor) * t.minor;
      for (let v = start; v <= this.o.max + 1e-9; v += t.minor) {
        const kind = v % t.major === 0 ? "major" : t.mid && v % t.mid === 0 ? "mid" : "minor";
        const left = (this.frac(v) * 100).toFixed(3) + "%";
        const tick = document.createElement("span");
        tick.className = "ms-tick " + kind;
        tick.style.left = left;
        frag.appendChild(tick);
        if (kind === "major" && t.label) {
          const lab = document.createElement("span");
          lab.className = "ms-tlabel";
          lab.style.left = left;
          lab.textContent = t.label(v);
          frag.appendChild(lab);
        }
      }
      this.line.insertBefore(frag, this.marker);
    }

    buildParts(wrap) {
      this.parts = this.o.parts.map((part, i) => {
        if (i > 0) {
          const sep = document.createElement("span");
          sep.className = "ms-sep";
          sep.textContent = ":";
          wrap.appendChild(sep);
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "odo";
        btn.title = "Click to type a value";
        const digits = document.createElement("span");
        digits.className = "odo-digits";
        btn.appendChild(digits);
        if (part.suffix) {
          const suf = document.createElement("span");
          suf.className = "odo-suffix";
          suf.textContent = part.suffix;
          btn.appendChild(suf);
        }
        const edit = document.createElement("input");
        edit.type = "text"; // plain text box: no up/down spinner arrows
        edit.addEventListener("input", () => { edit.value = edit.value.replace(/\D/g, ""); }); // digits only
        edit.className = "odo-edit hidden";
        edit.inputMode = "numeric";
        wrap.appendChild(btn);
        wrap.appendChild(edit);
        const odo = new Odometer(digits, part.digits, part.pad || " ");
        const p = Object.assign({ speedScale: 1 }, part, { btn, edit, odo });
        this.bindEdit(p);
        return p;
      });
    }

    showValue(instant) {
      this.parts.forEach((p) => p.odo.set(p.get(this.value), this.speed * p.speedScale, instant));
      this.marker.setAttribute("aria-valuenow", this.value);
    }

    /** Record a new value: track how fast it is changing so the digits can blur. */
    commit(v, quiet) {
      const now = performance.now();
      const dt = Math.max(16, now - this.lastChange) / 1000;
      this.speed = this.speed * 0.55 + (Math.abs(v - this.value) / dt) * 0.45;
      this.lastChange = now;
      this.value = v;
      this.showValue(false);
      clearTimeout(this.idle);
      this.idle = setTimeout(() => { this.speed = 0; this.showValue(false); }, 140);
      if (!quiet && this.o.onChange) this.o.onChange(v);
    }

    snap(v) { return Math.round(v / this.o.step) * this.o.step; }

    valueAt(clientX) {
      const r = this.line.getBoundingClientRect();
      const f = clamp((clientX - r.left) / r.width, 0, 1);
      return this.o.min + f * (this.o.max - this.o.min);
    }

    draw() { this.marker.style.left = (this.frac(this.pos) * 100).toFixed(3) + "%"; }

    moveTo(p) {
      this.pos = clamp(p, this.o.min, this.o.max);
      const v = this.snap(this.pos);
      if (v !== this.value) this.commit(v);
      this.draw();
    }

    stopGlide() {
      cancelAnimationFrame(this.raf);
      this.raf = null;
      this.vel = 0;
    }

    glide() {
      let last = performance.now();
      const range = this.o.max - this.o.min;
      const step = (now) => {
        const dt = Math.min(40, now - last);
        last = now;
        this.vel *= Math.pow(FRICTION, dt);
        let p = this.pos + this.vel * dt;
        if (p <= this.o.min || p >= this.o.max) { p = clamp(p, this.o.min, this.o.max); this.vel = 0; }
        this.moveTo(p);
        if (Math.abs(this.vel) > range * 0.00002) this.raf = requestAnimationFrame(step);
        else this.easeTo(clamp(this.snap(this.pos), this.o.min, this.o.max), 160);
      };
      this.raf = requestAnimationFrame(step);
    }

    /** Ease the marker to a position without changing the value. */
    easeTo(to, ms) {
      const from = this.pos;
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        this.pos = from + (to - from) * (1 - Math.pow(1 - k, 3));
        this.draw();
        this.raf = k < 1 ? requestAnimationFrame(step) : null;
      };
      this.raf = requestAnimationFrame(step);
    }

    bind() {
      let grabOffset = 0;

      this.track.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        this.stopGlide();
        this.dragging = true;
        this.host.classList.add("dragging");
        this.track.setPointerCapture(e.pointerId);
        this.marker.focus({ preventScroll: true });
        const at = this.valueAt(e.clientX);
        // grabbing the marker keeps it under the pointer; clicking the line jumps there
        grabOffset = e.target === this.marker ? at - this.pos : 0;
        this.samples = [{ t: performance.now(), p: at - grabOffset }];
        this.moveTo(at - grabOffset);
      });

      this.track.addEventListener("pointermove", (e) => {
        if (!this.dragging) return;
        const p = this.valueAt(e.clientX) - grabOffset;
        const t = performance.now();
        this.samples.push({ t, p });
        while (this.samples.length > 2 && t - this.samples[0].t > SAMPLE_MS) this.samples.shift();
        this.moveTo(p);
      });

      const release = (e) => {
        if (!this.dragging) return;
        this.dragging = false;
        this.host.classList.remove("dragging");
        try { this.track.releasePointerCapture(e.pointerId); } catch (_) { /* already released */ }
        const now = performance.now();
        const s = this.samples;
        const a = s[0], b = s[s.length - 1];
        const fresh = s.length > 1 && now - b.t < 60 && b.t > a.t;
        this.vel = fresh ? ((b.p - a.p) / (b.t - a.t)) * FLING : 0;   // value units per millisecond
        const range = this.o.max - this.o.min;
        if (Math.abs(this.vel) > range * 0.0003) this.glide();
        else { this.vel = 0; this.easeTo(clamp(this.snap(this.pos), this.o.min, this.o.max), 160); }
      };
      this.track.addEventListener("pointerup", release);
      this.track.addEventListener("pointercancel", release);

      this.marker.addEventListener("keydown", (e) => {
        const big = Math.max(this.o.step, this.snap((this.o.max - this.o.min) / 10));
        const map = {
          ArrowRight: this.o.step, ArrowUp: this.o.step, ArrowLeft: -this.o.step, ArrowDown: -this.o.step,
          PageUp: big, PageDown: -big,
        };
        let target = null;
        if (e.key in map) target = clamp(this.value, this.o.min, this.o.max) + map[e.key];
        else if (e.key === "Home") target = this.o.min;
        else if (e.key === "End") target = this.o.max;
        if (target === null) return;
        e.preventDefault();
        this.stopGlide();
        const v = this.snap(clamp(target, this.o.min, this.o.max));
        if (v !== this.value) this.commit(v);
        this.easeTo(v, 140);
      });
    }

    /** Click a box to type its part of the value (e.g. just the minutes). */
    bindEdit(p) {
      p.btn.addEventListener("click", () => {
        p.edit.value = p.get(this.value);
        p.btn.classList.add("hidden");
        p.edit.classList.remove("hidden");
        p.edit.focus();
        p.edit.select();
      });
      const finish = (save) => {
        if (p.edit.classList.contains("hidden")) return;
        if (save) {
          const n = parseInt(p.edit.value, 10);
          if (!isNaN(n) && n >= 0) this.setValue(p.compose(this.value, n), true);
        }
        p.edit.classList.add("hidden");
        p.btn.classList.remove("hidden");
      };
      p.edit.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); finish(true); }
        else if (e.key === "Escape") { e.preventDefault(); finish(false); }
      });
      p.edit.addEventListener("blur", () => finish(true));
    }

    /** Set the value from outside (or from typing); the marker eases there. */
    setValue(v, notify) {
      if (this.dragging || this.raf) return;
      v = Math.round(clamp(v, this.o.editMin, this.o.editMax)); // typed values need not land on a step
      if (v === this.value) return;
      this.lastChange = 0; // a typed jump is not "fast scrolling", so no blur
      this.speed = 0;
      this.commit(v, !notify);
      this.easeTo(clamp(v, this.o.min, this.o.max), 300);
    }
  }

  window.MomentumSlider = MomentumSlider;
})();
