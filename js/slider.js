/* Momentum slider: drag or flick the thumb, and it glides with friction.
   The value is shown on a rolling-digit counter that blurs while it changes fast. */
(function () {
  "use strict";

  const FRICTION = 0.9945;       // velocity multiplier per millisecond while gliding
  const SAMPLE_MS = 90;          // pointer history used to measure the flick speed
  const DIGIT_H = 1.25;          // em height of one digit row

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  class Odometer {
    constructor(host, digits) {
      this.host = host;
      this.cols = [];
      this.speed = 0;            // smoothed value-change rate, units per second
      this.lastChange = 0;
      this.value = null;
      this.idle = null;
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

    set(value, instant) {
      const now = performance.now();
      if (this.value !== null && value !== this.value && !instant) {
        const dt = Math.max(16, now - this.lastChange) / 1000;
        const inst = Math.abs(value - this.value) / dt;
        this.speed = this.speed * 0.55 + inst * 0.45;
      }
      this.lastChange = now;
      this.value = value;
      this.render(instant);
      clearTimeout(this.idle);
      // once changes stop, let the speed (and blur) settle back to zero
      this.idle = setTimeout(() => { this.speed = 0; this.render(false); }, 140);
    }

    render(instant) {
      const str = String(Math.round(this.value)).padStart(this.cols.length, " ");
      const fast = this.speed > 25;
      this.cols.forEach(({ col, strip, place }, i) => {
        const ch = str[i];
        const lead = ch === " ";
        col.classList.toggle("lead", lead);
        const d = lead ? 0 : +ch;
        // each column turns over 10x slower than the one to its right
        const colSpeed = this.speed / Math.pow(10, place);
        const blur = clamp((colSpeed - 6) / 10, 0, 2.6);
        strip.style.transitionDuration = instant ? "0ms" : (fast ? "90ms, 120ms" : "320ms, 160ms");
        strip.style.transform = "translateY(" + (-d * DIGIT_H) + "em)";
        strip.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "none";
      });
    }
  }

  class MomentumSlider {
    /**
     * opts: { min, max, step, value, editMin, editMax, suffix, label, onChange(value) }
     * The slider covers min..max; typing into the number can go to editMin..editMax.
     */
    constructor(host, opts) {
      this.o = Object.assign({ min: 0, max: 100, step: 1, suffix: "", label: "Value" }, opts);
      if (this.o.editMin === undefined) this.o.editMin = this.o.min;
      if (this.o.editMax === undefined) this.o.editMax = this.o.max;
      this.value = this.snap(clamp(this.o.value ?? this.o.min, this.o.editMin, this.o.editMax));
      this.pos = clamp(this.value, this.o.min, this.o.max);   // continuous thumb position
      this.vel = 0;
      this.dragging = false;
      this.raf = null;
      this.samples = [];

      host.classList.add("ms");
      host.innerHTML =
        '<div class="ms-track"><div class="ms-fill"></div>' +
        '<div class="ms-thumb" tabindex="0" role="slider"></div></div>' +
        '<button type="button" class="odo" title="Click to type a value"><span class="odo-digits"></span>' +
        (this.o.suffix ? '<span class="odo-suffix">' + this.o.suffix + "</span>" : "") + "</button>" +
        '<input class="odo-edit hidden" type="number" inputmode="numeric" />';
      this.host = host;
      this.track = host.querySelector(".ms-track");
      this.fill = host.querySelector(".ms-fill");
      this.thumb = host.querySelector(".ms-thumb");
      this.odoBtn = host.querySelector(".odo");
      this.edit = host.querySelector(".odo-edit");
      this.thumb.setAttribute("aria-label", this.o.label);
      this.thumb.setAttribute("aria-valuemin", this.o.min);
      this.thumb.setAttribute("aria-valuemax", this.o.max);
      this.edit.min = this.o.editMin;
      this.edit.max = this.o.editMax;

      this.odo = new Odometer(host.querySelector(".odo-digits"), String(this.o.editMax).length);
      this.odo.set(this.value, true);
      this.draw();
      this.bind();
    }

    snap(v) { return Math.round(v / this.o.step) * this.o.step; }

    valueAt(clientX) {
      const r = this.track.getBoundingClientRect();
      const f = clamp((clientX - r.left) / r.width, 0, 1);
      return this.o.min + f * (this.o.max - this.o.min);
    }

    draw() {
      const f = (clamp(this.pos, this.o.min, this.o.max) - this.o.min) / (this.o.max - this.o.min);
      const pct = (f * 100).toFixed(3) + "%";
      this.thumb.style.left = pct;
      this.fill.style.width = pct;
      this.thumb.setAttribute("aria-valuenow", this.value);
    }

    /** Move the thumb to a continuous position and update the value if it crossed a step. */
    moveTo(p) {
      this.pos = clamp(p, this.o.min, this.o.max);
      const v = this.snap(this.pos);
      // the value can sit above the slider's max when it was typed in; dragging takes over again
      if (v !== this.value) this.commit(v);
      this.draw();
    }

    commit(v, instant) {
      this.value = v;
      this.odo.set(v, instant);
      if (this.o.onChange) this.o.onChange(v);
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
        else this.settle();
      };
      this.raf = requestAnimationFrame(step);
    }

    /** Ease the thumb onto the exact snapped value. */
    settle() {
      const from = this.pos, to = clamp(this.snap(this.pos), this.o.min, this.o.max);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 160);
        this.pos = from + (to - from) * (1 - Math.pow(1 - k, 3));
        this.draw();
        if (k < 1) this.raf = requestAnimationFrame(step);
        else this.raf = null;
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
        this.thumb.focus({ preventScroll: true });
        const at = this.valueAt(e.clientX);
        // grabbing the thumb keeps it under the finger; clicking the track jumps there
        grabOffset = e.target === this.thumb ? at - this.pos : 0;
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
        this.vel = fresh ? (b.p - a.p) / (b.t - a.t) : 0;   // value units per millisecond
        const range = this.o.max - this.o.min;
        if (Math.abs(this.vel) > range * 0.0004) this.glide();
        else { this.vel = 0; this.settle(); }
      };
      this.track.addEventListener("pointerup", release);
      this.track.addEventListener("pointercancel", release);

      this.thumb.addEventListener("keydown", (e) => {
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
        this.pos = clamp(target, this.o.min, this.o.max);
        const v = this.snap(this.pos);
        if (v !== this.value) this.commit(v);
        this.draw();
      });

      // Click the number to type an exact value
      this.odoBtn.addEventListener("click", () => {
        this.edit.value = this.value;
        this.odoBtn.classList.add("hidden");
        this.edit.classList.remove("hidden");
        this.edit.focus();
        this.edit.select();
      });
      const finishEdit = (save) => {
        if (this.edit.classList.contains("hidden")) return;
        if (save) {
          const n = parseInt(this.edit.value, 10);
          if (!isNaN(n)) this.setValue(clamp(n, this.o.editMin, this.o.editMax), true);
        }
        this.edit.classList.add("hidden");
        this.odoBtn.classList.remove("hidden");
      };
      this.edit.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); finishEdit(true); }
        else if (e.key === "Escape") { e.preventDefault(); finishEdit(false); }
      });
      this.edit.addEventListener("blur", () => finishEdit(true));
    }

    /** Set the value from outside (or from typing); the thumb eases there. */
    setValue(v, notify) {
      if (this.dragging || this.raf) return;
      v = Math.round(clamp(v, this.o.editMin, this.o.editMax)); // typed values need not land on a step
      if (v === this.value) return;
      this.value = v;
      this.odo.set(v);
      if (notify && this.o.onChange) this.o.onChange(v);
      const from = this.pos, to = clamp(v, this.o.min, this.o.max);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 300);
        this.pos = from + (to - from) * (1 - Math.pow(1 - k, 3));
        this.draw();
        this.raf = k < 1 ? requestAnimationFrame(step) : null;
      };
      this.raf = requestAnimationFrame(step);
    }
  }

  window.MomentumSlider = MomentumSlider;
})();
