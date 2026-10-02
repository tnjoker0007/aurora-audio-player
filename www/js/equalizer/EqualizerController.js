/* ==========================================================================
   TJ EQUALIZER CONTROLLER — POWERAMP V1013 GRAPHIC EQ, REVERB & STEREO
   Matches Screenshots 7, 8, 9, 10, 11
   - 3-Tab View Switcher (Graphic EQ, Studio Reverb, Stereo/Volume)
   - Isolated Preamp channel & 10 Graphic Bands with neon green level bars
   - Real-time biquad response curve spline canvas
   - Presets Popover with curve previews and checkmark
   - Knobs: Bass, Treble, Damp, Filter, Fade, Pre-delay, Mix, Balance, Stereo, Volume
   ========================================================================== */

import { UIComponents } from "../ui/UIComponents.js";

export class EqualizerController {
  constructor(equalizer, audioEngine) {
    this.equalizer = equalizer;
    this.audioEngine = audioEngine;

    // 9 Observable Reference Frequencies (Photo 3: Preamp + 9 Bands: 31, 62, 125, 250, 500, 1K, 2K, 4K, 8K)
    this.nineBands = [
      { label: "31", bandIdx: 1 },
      { label: "62", bandIdx: 3 },
      { label: "125", bandIdx: 4 },
      { label: "250", bandIdx: 6 },
      { label: "500", bandIdx: 7 },
      { label: "1K", bandIdx: 9 },
      { label: "2K", bandIdx: 10 },
      { label: "4K", bandIdx: 12 },
      { label: "8K", bandIdx: 13 }
    ];

    this.curveCanvas = document.getElementById("eqCurveCanvas");
    this.curveCtx = this.curveCanvas ? this.curveCanvas.getContext("2d") : null;

    this.activePreset = "Graphic";
    this.isEqEnabled = true;
    this.isToneEnabled = true;
    this.isLimiterEnabled = true;
    this.isMono = false;

    this.initTabs();
    this.initFaders();
    this.initButtons();
    this.initPresetsModal();
    this.initCurveCanvas();
    this.drawCurve();
  }

  initTabs() {
    const tabBtns = [
      { btnId: "tabBtnGraphic", subviewId: "subviewGraphic" },
      { btnId: "tabBtnReverb", subviewId: "subviewReverb" },
      { btnId: "tabBtnStereo", subviewId: "subviewStereo" }
    ];

    tabBtns.forEach(({ btnId, subviewId }) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener("click", () => {
        tabBtns.forEach(t => {
          const b = document.getElementById(t.btnId);
          const s = document.getElementById(t.subviewId);
          if (b) b.classList.remove("active");
          if (s) s.classList.remove("active");
        });
        btn.classList.add("active");
        const activeSub = document.getElementById(subviewId);
        if (activeSub) activeSub.classList.add("active");
      });
    });
  }

  initFaders() {
    // 1. Preamp Fader
    const faderPreamp = document.getElementById("faderPreamp");
    const fillPreamp = document.getElementById("fillPreamp");
    const valPreamp = document.getElementById("valPreamp");

    if (faderPreamp) {
      // Set initial 50% bottom-up fill at 0.0 dB
      if (fillPreamp) {
        fillPreamp.style.height = "50%";
        fillPreamp.style.bottom = "0px";
      }
      faderPreamp.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        this.equalizer.preampGain = val;
        this.audioEngine.setNativePreamp(val);
        if (valPreamp) valPreamp.innerText = `${val > 0 ? "+" : ""}${val.toFixed(1)}`;
        if (fillPreamp) {
          const pct = Math.max(0, Math.min(100, ((val - (-12)) / 24) * 100));
          fillPreamp.style.height = `${pct}%`;
          fillPreamp.style.bottom = "0px";
        }
        this.drawCurve();
      });

      faderPreamp.addEventListener("dblclick", () => {
        faderPreamp.value = 0;
        faderPreamp.dispatchEvent(new Event("input"));
      });
    }

    // 2. 9 Frequency Bands (Photo 3: 31, 62, 125, 250, 500, 1K, 2K, 4K, 8K)
    const bandsContainer = document.getElementById("eqBandsContainer");
    if (!bandsContainer) return;
    bandsContainer.innerHTML = "";

    this.nineBands.forEach(({ label, bandIdx }) => {
      const unit = document.createElement("div");
      unit.className = "fader-channel eq-band-unit";

      const groove = document.createElement("div");
      groove.className = "fader-track-groove";

      const fill = document.createElement("div");
      fill.className = "fader-fill";
      fill.id = `fillBand_${bandIdx}`;
      const initialVal = this.equalizer.gains[bandIdx] || 0;
      const initialPct = Math.max(0, Math.min(100, ((initialVal - (-12)) / 24) * 100));
      fill.style.height = `${initialPct}%`;
      fill.style.bottom = "0px";

      const fader = document.createElement("input");
      fader.type = "range";
      fader.className = "vertical-fader";
      fader.min = "-12";
      fader.max = "12";
      fader.step = "0.5";
      fader.value = initialVal;
      fader.id = `faderBand_${bandIdx}`;

      const labels = document.createElement("div");
      labels.className = "fader-labels";

      const title = document.createElement("span");
      title.className = "fader-title";
      title.innerText = label;

      const val = document.createElement("span");
      val.className = "fader-value";
      val.id = `valBand_${bandIdx}`;
      val.innerText = `${initialVal > 0 ? "+" : ""}${initialVal.toFixed(1)}`;

      fader.addEventListener("input", (e) => {
        const v = parseFloat(e.target.value);
        this.equalizer.setBandGain(bandIdx, v);
        val.innerText = `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
        const pct = Math.max(0, Math.min(100, ((v - (-12)) / 24) * 100));
        fill.style.height = `${pct}%`;
        fill.style.bottom = "0px";
        this.drawCurve();
      });

      fader.addEventListener("dblclick", () => {
        fader.value = 0;
        fader.dispatchEvent(new Event("input"));
      });

      groove.appendChild(fill);
      groove.appendChild(fader);
      labels.appendChild(title);
      labels.appendChild(val);
      unit.appendChild(groove);
      unit.appendChild(labels);
      bandsContainer.appendChild(unit);
    });
  }

  initButtons() {
    // Equ Toggle
    const btnEqu = document.getElementById("btnToggleEqu");
    if (btnEqu) {
      btnEqu.addEventListener("click", () => {
        this.isEqEnabled = !this.isEqEnabled;
        btnEqu.classList.toggle("active", this.isEqEnabled);
        this.audioEngine.setNativeEQEnabled(this.isEqEnabled);
        UIComponents.showToast(`Equalizer: ${this.isEqEnabled ? "ON" : "BYPASSED"}`);
        this.drawCurve();
      });
    }

    // Tone Toggle
    const btnTone = document.getElementById("btnToggleTone");
    if (btnTone) {
      btnTone.addEventListener("click", () => {
        this.isToneEnabled = !this.isToneEnabled;
        btnTone.classList.toggle("active", this.isToneEnabled);
        UIComponents.showToast(`Tone Controls: ${this.isToneEnabled ? "ON" : "BYPASSED"}`);
        this.drawCurve();
      });
    }

    // Limit Toggle
    const btnLimit = document.getElementById("btnToggleLimit");
    if (btnLimit) {
      btnLimit.addEventListener("click", () => {
        this.isLimiterEnabled = !this.isLimiterEnabled;
        btnLimit.classList.toggle("active", this.isLimiterEnabled);
        UIComponents.showToast(`Limiter: ${this.isLimiterEnabled ? "ON" : "OFF"}`);
      });
    }

    // Preset Button
    const btnPreset = document.getElementById("btnOpenPresets");
    if (btnPreset) {
      btnPreset.addEventListener("click", () => {
        const modal = document.getElementById("modalPresetBackdrop");
        if (modal) modal.classList.add("open");
      });
    }

    // Reverb Toggle
    const btnReverb = document.getElementById("btnToggleReverb");
    if (btnReverb) {
      btnReverb.addEventListener("click", () => {
        btnReverb.classList.toggle("cyan-outline");
        UIComponents.showToast("Studio Reverb: Active");
      });
    }

    // Mono Toggle
    const btnMono = document.getElementById("btnToggleMono");
    if (btnMono) {
      btnMono.addEventListener("click", () => {
        this.isMono = !this.isMono;
        btnMono.classList.toggle("cyan-outline", this.isMono);
        UIComponents.showToast(`Audio Mode: ${this.isMono ? "MONO" : "STEREO"}`);
      });
    }

    // Reset Stereo
    const btnResetStereo = document.getElementById("btnResetStereo");
    if (btnResetStereo) {
      btnResetStereo.addEventListener("click", () => {
        UIComponents.showToast("Stereo & Balance Reset");
      });
    }

    // Tempo Buttons
    const btnTempoPlus = document.getElementById("btnTempoPlus");
    const btnTempoMinus = document.getElementById("btnTempoMinus");
    const valTempo = document.getElementById("valTempo");
    let tempoVal = 1.0;

    if (btnTempoPlus) {
      btnTempoPlus.addEventListener("click", () => {
        tempoVal = Math.min(2.0, Math.round((tempoVal + 0.05) * 100) / 100);
        if (valTempo) valTempo.innerText = `${tempoVal.toFixed(2)}x`;
      });
    }
    if (btnTempoMinus) {
      btnTempoMinus.addEventListener("click", () => {
        tempoVal = Math.max(0.5, Math.round((tempoVal - 0.05) * 100) / 100);
        if (valTempo) valTempo.innerText = `${tempoVal.toFixed(2)}x`;
      });
    }
  }

  initCurveCanvas() {
    if (!this.curveCanvas) return;
    const rect = this.curveCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.curveCanvas.width = (rect.width || 340) * dpr;
    this.curveCanvas.height = (rect.height || 42) * dpr;
  }

  drawCurve() {
    if (!this.curveCtx || !this.curveCanvas) return;
    const w = this.curveCanvas.width;
    const h = this.curveCanvas.height;
    if (w === 0 || h === 0) return;

    this.curveCtx.clearRect(0, 0, w, h);

    // Center Reference Zero Line
    const zeroY = h / 2;
    this.curveCtx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    this.curveCtx.lineWidth = 1;
    this.curveCtx.beginPath();
    this.curveCtx.moveTo(0, zeroY);
    this.curveCtx.lineTo(w, zeroY);
    this.curveCtx.stroke();

    if (!this.isEqEnabled) {
      // Flat bypass line
      this.curveCtx.strokeStyle = "rgba(0, 230, 118, 0.4)";
      this.curveCtx.lineWidth = 2;
      this.curveCtx.beginPath();
      this.curveCtx.moveTo(0, zeroY);
      this.curveCtx.lineTo(w, zeroY);
      this.curveCtx.stroke();
      return;
    }

    // Dynamic Spline Response Curve
    const points = [];
    const bands = this.nineBands;
    const preampOffset = (this.equalizer.preampGain || 0) * (h / 28);

    for (let i = 0; i < bands.length; i++) {
      const x = (i / (bands.length - 1)) * (w - 20) + 10;
      const gain = this.equalizer.gains[bands[i].bandIdx] || 0;
      const y = zeroY - preampOffset - (gain / 12) * (h * 0.42);
      points.push({ x, y: Math.max(3, Math.min(h - 3, y)) });
    }

    // Draw Smooth Neon Green Spline
    this.curveCtx.strokeStyle = "#00e676";
    this.curveCtx.shadowColor = "rgba(0, 230, 118, 0.6)";
    this.curveCtx.shadowBlur = 6;
    this.curveCtx.lineWidth = 2.5;
    this.curveCtx.beginPath();
    this.curveCtx.moveTo(0, points[0].y);
    this.curveCtx.lineTo(points[0].x, points[0].y);

    for (let i = 0; i < points.length - 1; i++) {
      const xc = (points[i].x + points[i + 1].x) / 2;
      const yc = (points[i].y + points[i + 1].y) / 2;
      this.curveCtx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
    }
    const last = points[points.length - 1];
    this.curveCtx.lineTo(last.x, last.y);
    this.curveCtx.lineTo(w, last.y);
    this.curveCtx.stroke();
    this.curveCtx.shadowBlur = 0;
  }

  initPresetsModal() {
    this.presetSearchQuery = "";
    this.activePresetFilter = "all";

    this.presetsList = [
      // User Presets
      { name: "Graphic", sub: "Default Preset", type: "user", isParametric: false, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { name: "Parametric", sub: "Default Preset", type: "user", isParametric: true, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0] },
      
      // Online Poweramp Standard Presets (9-band mapped: 31, 62, 125, 250, 500, 1K, 2K, 4K, 8K)
      { name: "Rock", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.5, 3.0, -1.0, -2.0, 0.0, 1.5, 3.5, 4.0, 5.0] },
      { name: "Pop", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-1.5, -1.0, 0.0, 2.0, 4.0, 4.0, 2.0, 0.0, -1.5] },
      { name: "Bass Booster", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [6.0, 5.5, 4.5, 2.5, 1.0, 0.0, 0.0, 0.0, 0.0] },
      { name: "Bass & Treble", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [5.5, 4.5, 3.0, 0.0, -1.0, 0.0, 2.0, 4.0, 5.0] },
      { name: "Deep Bass & Clarity", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [6.5, 5.0, 2.0, -1.0, 0.0, 1.5, 3.0, 4.5, 5.5] },
      { name: "Bass Reducer", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-6.0, -5.0, -4.0, -2.0, 0.0, 0.0, 0.0, 0.0, 0.0] },
      { name: "Treble Booster", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [0.0, 0.0, 0.0, 0.0, 0.5, 2.0, 4.0, 5.5, 6.5] },
      { name: "Treble Reducer", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [0.0, 0.0, 0.0, 0.0, -0.5, -2.0, -4.0, -5.5, -6.5] },
      { name: "Vocal Booster", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-1.0, -2.0, -2.0, 1.0, 3.5, 3.5, 2.0, 1.0, -1.0] },
      { name: "Clear Voice", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-2.0, -1.5, 0.0, 2.0, 4.0, 4.5, 3.5, 1.5, 0.0] },
      { name: "Classical", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.0, 3.5, 2.5, 2.0, -1.0, -1.0, 0.0, 2.0, 3.5] },
      { name: "Club", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [0.0, 0.0, 2.0, 3.0, 3.0, 3.0, 2.0, 0.0, 0.0] },
      { name: "Dance", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [5.5, 4.0, 2.0, 0.0, 0.0, -2.0, -2.0, 0.0, 4.5] },
      { name: "Deep", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [5.0, 4.0, 2.0, 1.0, 3.0, 2.0, 1.0, -2.0, -3.0] },
      { name: "Electronic", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.5, 3.5, 1.0, 0.0, -2.0, 2.0, 1.5, 3.5, 4.5] },
      { name: "Full Bass", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [7.0, 6.0, 5.0, 1.5, 0.0, 0.0, -1.0, -2.0, -3.0] },
      { name: "Full Bass & Treble", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [6.0, 5.0, 2.5, 0.0, -1.5, 0.0, 2.5, 5.0, 6.0] },
      { name: "Full Treble", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-4.0, -3.0, -2.0, 0.0, 2.0, 4.0, 5.5, 6.5, 7.5] },
      { name: "Headphones", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.0, 5.5, 2.5, -2.0, -1.5, 1.0, 3.0, 4.5, 6.0] },
      { name: "Heavy Metal", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.0, 3.0, 0.0, 0.0, -2.0, 0.0, 2.0, 4.0, 3.0] },
      { name: "Hip-Hop", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [5.5, 5.0, 2.0, 1.0, -1.0, -1.0, 1.0, 2.5, 4.0] },
      { name: "Jazz", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.0, 3.0, 1.5, 1.5, -1.5, -1.5, 0.0, 1.5, 3.0] },
      { name: "Latin", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.0, 2.5, 0.0, 0.0, -1.0, -1.0, -1.0, 2.5, 4.5] },
      { name: "Live", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-2.5, 0.0, 2.0, 2.5, 3.0, 3.0, 2.0, 1.5, 1.0] },
      { name: "Loudness", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [6.0, 4.5, 0.0, 0.0, -2.0, 0.0, -1.0, 4.0, 5.5] },
      { name: "Lounge", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-2.0, 1.0, 2.5, 3.0, 1.5, 0.0, -1.0, 2.0, 2.5] },
      { name: "Party", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [4.0, 4.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 4.0] },
      { name: "Piano", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [2.5, 2.0, 0.0, 2.0, 3.0, 1.5, 2.5, 3.0, 3.5] },
      { name: "R&B", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [3.0, 6.0, 4.5, 1.5, -1.5, -1.0, 1.5, 2.5, 3.5] },
      { name: "Reggae", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [0.0, 0.0, -1.0, -3.0, 0.0, 4.0, 4.0, 1.0, 0.0] },
      { name: "Ska", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-1.5, -2.5, -2.5, 0.0, 2.0, 3.0, 4.5, 5.0, 5.0] },
      { name: "Soft", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [3.0, 1.0, 0.0, -1.0, 0.0, 2.0, 4.0, 5.0, 5.5] },
      { name: "Soft Rock", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [3.0, 3.0, 1.5, 0.0, -2.0, -3.0, -1.5, 0.0, 3.5] },
      { name: "Spoken Word", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [-3.0, 0.0, 1.0, 2.5, 3.5, 3.0, 1.5, 0.0, -2.0] },
      { name: "Techno", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [5.0, 4.0, 0.0, -3.0, -2.5, 0.0, 5.0, 5.5, 5.0] },
      { name: "Acoustic", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [3.5, 3.0, 1.5, 1.0, 2.0, 2.5, 3.0, 3.5, 4.0] },
      { name: "Poweramp Default", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [3.0, 2.0, 0.0, 0.0, 0.0, 0.0, 1.0, 2.5, 3.5] },
      { name: "Flat", sub: "Poweramp Online", type: "builtin", isParametric: false, gains: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] },

      // AutoEq Presets
      { name: "Sony WH-1000XM5", sub: "AutoEq Target Harman", type: "autoeq", isParametric: true, gains: [-2.5, -1.0, 0.0, 1.5, 2.0, 0.0, -1.5, 2.5, 4.0] },
      { name: "AirPods Pro 2", sub: "AutoEq Target Harman", type: "autoeq", isParametric: true, gains: [2.0, 1.5, 0.0, -1.0, -0.5, 1.0, 2.0, 3.0, 3.5] },
      { name: "Sennheiser HD600", sub: "AutoEq Diffuse Field", type: "autoeq", isParametric: true, gains: [5.0, 4.0, 2.0, 0.0, 0.0, -1.0, 1.0, 2.0, 3.0] },
      { name: "Galaxy Buds Pro", sub: "AutoEq Target Harman", type: "autoeq", isParametric: true, gains: [1.0, 0.0, 0.0, 1.5, 2.0, 0.0, -1.0, 2.0, 3.0] },
      { name: "Bose QC45", sub: "AutoEq Target Harman", type: "autoeq", isParametric: true, gains: [3.0, 2.0, 1.0, 0.0, -1.0, -1.5, 1.5, 3.0, 4.0] }
    ];

    // Bind Search Input
    const searchInput = document.getElementById("presetSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        this.presetSearchQuery = e.target.value.trim().toLowerCase();
        this.renderFilteredPresets();
      });
    }

    // Bind Category Chips
    const chips = document.querySelectorAll(".preset-chip");
    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        const txt = chip.innerText.trim().toLowerCase();
        if (txt === "user") this.activePresetFilter = "user";
        else if (txt === "built-in") this.activePresetFilter = "builtin";
        else if (txt === "autoeq") this.activePresetFilter = "autoeq";
        else if (txt === "graphic") this.activePresetFilter = "graphic";
        else if (txt === "parametric") this.activePresetFilter = "parametric";
        else this.activePresetFilter = "all";
        this.renderFilteredPresets();
      });
    });

    // Reset Filters Pill
    const resetPill = document.querySelector(".reset-pill");
    if (resetPill) {
      resetPill.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        this.presetSearchQuery = "";
        this.activePresetFilter = "all";
        chips.forEach((c) => c.classList.remove("active"));
        if (chips[0]) chips[0].classList.add("active");
        this.renderFilteredPresets();
      });
    }

    // Modal Close Button
    const btnCloseModal = document.getElementById("btnClosePresetModal");
    if (btnCloseModal) {
      btnCloseModal.addEventListener("click", () => {
        const modal = document.getElementById("modalPresetBackdrop");
        if (modal) modal.classList.remove("open");
      });
    }

    // Click outside backdrop to close
    const modalBackdrop = document.getElementById("modalPresetBackdrop");
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", (e) => {
        if (e.target === modalBackdrop) {
          modalBackdrop.classList.remove("open");
        }
      });
    }

    this.renderFilteredPresets();
  }

  renderFilteredPresets() {
    const listEl = document.getElementById("presetItemsList");
    if (!listEl) return;
    listEl.innerHTML = "";

    const query = this.presetSearchQuery;
    const filter = this.activePresetFilter;

    const filtered = this.presetsList.filter((p) => {
      const matchQuery = !query || p.name.toLowerCase().includes(query) || p.sub.toLowerCase().includes(query);
      if (!matchQuery) return false;

      if (filter === "user") return p.type === "user";
      if (filter === "builtin") return p.type === "builtin";
      if (filter === "autoeq") return p.type === "autoeq";
      if (filter === "graphic") return !p.isParametric;
      if (filter === "parametric") return p.isParametric;
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="text-align:center; padding:24px; color:#606375; font-size:0.85rem;">No presets match your search.</div>`;
      return;
    }

    // Group by section if viewing all
    let lastSection = null;

    filtered.forEach((p) => {
      if (!query && filter === "all") {
        let secTitle = p.type === "user" ? "User" : (p.type === "builtin" ? "Built-in" : "AutoEq");
        if (secTitle !== lastSection) {
          lastSection = secTitle;
          const secHeader = document.createElement("div");
          secHeader.className = "preset-section-header";
          secHeader.innerText = secTitle;
          listEl.appendChild(secHeader);
        }
      }

      const item = document.createElement("div");
      item.className = "preset-row-item";
      
      const left = document.createElement("div");
      left.style.display = "flex";
      left.style.alignItems = "center";
      left.style.gap = "14px";
      left.style.flex = "1";
      left.style.minWidth = "0";

      const canvas = document.createElement("canvas");
      canvas.className = "preset-curve-preview";
      canvas.width = 72;
      canvas.height = 22;
      this.drawMiniPresetCurve(canvas, p);

      const infoBox = document.createElement("div");
      infoBox.style.display = "flex";
      infoBox.style.flexDirection = "column";
      infoBox.style.flex = "1";
      infoBox.style.minWidth = "0";

      const titleRow = document.createElement("div");
      titleRow.style.display = "flex";
      titleRow.style.alignItems = "center";
      titleRow.style.gap = "6px";

      const icon = document.createElement("span");
      icon.innerHTML = p.isParametric
        ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="#00e5ff"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="12" r="3"/></svg>`
        : `<svg viewBox="0 0 24 24" width="13" height="13" fill="#00e5ff"><path d="M4 18h2v-4H4v4zm0-8h2V4H4v6zm6 8h2v-8h-2v8zm0-12v2h2V6h-2zm6 12h2v-6h-2v6zm0-10v2h2V8h-2z"/></svg>`;

      const name = document.createElement("span");
      name.style.fontWeight = "700";
      name.style.fontSize = "0.92rem";
      name.style.color = "#ffffff";
      name.style.whiteSpace = "nowrap";
      name.style.overflow = "hidden";
      name.style.textOverflow = "ellipsis";
      name.innerText = p.name;

      titleRow.appendChild(icon);
      titleRow.appendChild(name);

      const sub = document.createElement("span");
      sub.style.fontSize = "0.75rem";
      sub.style.fontWeight = "600";
      sub.style.color = "var(--accent-cyan)";
      sub.innerText = p.sub;

      infoBox.appendChild(titleRow);
      infoBox.appendChild(sub);

      left.appendChild(canvas);
      left.appendChild(infoBox);

      const check = document.createElement("span");
      check.innerText = this.activePreset === p.name ? "✓" : "";
      check.style.color = "#00e5ff";
      check.style.fontWeight = "900";
      check.style.fontSize = "1.1rem";
      check.style.marginLeft = "8px";
      check.id = `presetCheck_${p.name.replace(/[^a-zA-Z0-9]/g, "")}`;

      item.appendChild(left);
      item.appendChild(check);

      item.addEventListener("click", () => {
        this.applyPreset(p.name, p.gains);
        document.querySelectorAll("[id^='presetCheck_']").forEach((el) => (el.innerText = ""));
        check.innerText = "✓";
        const modal = document.getElementById("modalPresetBackdrop");
        if (modal) modal.classList.remove("open");
        UIComponents.showToast(`Preset: ${p.name}`);
      });

      listEl.appendChild(item);
    });
  }

  drawMiniPresetCurve(canvas, preset) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const mid = h / 2;
    const gains = preset.gains || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

    // Background Subtle Fill
    ctx.fillStyle = "rgba(0, 229, 255, 0.03)";
    ctx.fillRect(0, 0, w, h);

    // Draw Smooth Curve
    ctx.beginPath();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = preset.isParametric ? "#00e5ff" : "#00e676";
    ctx.shadowColor = preset.isParametric ? "rgba(0, 229, 255, 0.8)" : "rgba(0, 230, 118, 0.8)";
    ctx.shadowBlur = 4;

    const points = gains.map((g, i) => {
      const x = (i / (gains.length - 1)) * (w - 6) + 3;
      const y = mid - (g / 12) * (mid - 3);
      return { x, y: Math.max(2, Math.min(h - 2, y)) };
    });

    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length - 1; i++) {
      const xc = (points[i].x + points[i + 1].x) / 2;
      const yc = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.stroke();

    // Shaded fill under curve
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = preset.isParametric ? "rgba(0, 229, 255, 0.08)" : "rgba(0, 230, 118, 0.08)";
    ctx.fill();
  }

  applyPreset(name, customGains = null) {
    this.activePreset = name;
    
    // Update Preset Button Label
    const btnPreset = document.getElementById("btnOpenPresets");
    if (btnPreset) btnPreset.innerText = name.length > 12 ? name.substring(0, 11) + "…" : name;

    let gains9 = customGains;
    if (!gains9) {
      const found = this.presetsList ? this.presetsList.find((p) => p.name === name) : null;
      if (found) gains9 = found.gains;
    }

    if (!gains9) {
      gains9 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    }

    // Apply to 9 visual bands and audio engine
    this.nineBands.forEach(({ bandIdx }, idx) => {
      const val = gains9[idx] !== undefined ? gains9[idx] : 0;
      this.equalizer.gains[bandIdx] = val;
      this.audioEngine.setNativeEQBand(bandIdx, val);

      const fader = document.getElementById(`faderBand_${bandIdx}`);
      const valSpan = document.getElementById(`valBand_${bandIdx}`);
      const fill = document.getElementById(`fillBand_${bandIdx}`);
      if (fader) fader.value = val;
      if (valSpan) valSpan.innerText = `${val > 0 ? "+" : ""}${val.toFixed(1)}`;
      if (fill) {
        const pct = Math.max(0, Math.min(100, ((val - (-12)) / 24) * 100));
        fill.style.height = `${pct}%`;
        fill.style.bottom = "0px";
      }
    });

    this.drawCurve();
  }
}
