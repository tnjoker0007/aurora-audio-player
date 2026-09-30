/* ==========================================================================
   TJ EQUALIZER & PRESETS MANAGER
   20-Band Biquad Filter Engine & 20 Factory Presets
   ========================================================================== */

export class Equalizer {
  constructor(audioEngine) {
    this.audioEngine = audioEngine;
    
    // 20 Standard Center Frequencies (Hz)
    this.frequencies = [
      "20", "31", "50", "80", "125", "200", "315", "500", "800", "1.25k",
      "2k", "3.15k", "5k", "8k", "10k", "12.5k", "14k", "16k", "18k", "20k"
    ];
    
    this.gains = new Array(20).fill(0.0);
    this.masterEnabled = true;
    this.abModeBypass = false;
    this.preampGain = 0.0;

    this.factoryPresets = {
      "Flat": new Array(20).fill(0),
      "Acoustic": [3, 3, 2, 1, 1, 1, 0, 1, 2, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0],
      "Bass Booster": [6, 5, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "Bass Reducer": [-6, -5, -4, -3, -2, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "Classical": [5, 4, 3, 2, -1, -1, 0, 2, 3, 4, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0],
      "Dance": [4, 4, 3, 0, 1, 2, 3, 3, 2, 0, 0, -1, -2, -1, 0, 2, 3, 4, 4, 4],
      "Deep": [5, 4, 3, 2, 1, 0, -1, -2, -1, 0, 1, 0, -1, -2, -1, 0, 1, 2, 2, 2],
      "Electronic": [4, 3, 1, 0, -2, 2, 1, 0, 1, 3, 4, 3, 2, 1, 2, 3, 4, 4, 3, 3],
      "Hip-Hop": [5, 4, 3, 1, -1, 0, -1, 1, 0, 1, 2, 1, 0, 1, 2, 3, 3, 2, 1, 1],
      "Jazz": [4, 3, 2, 1, -1, -2, 0, 1, 2, 3, 3, 2, 1, 0, 1, 2, 3, 3, 2, 2],
      "Latin": [4, 3, 2, 0, -1, -1, -1, 0, 1, 2, 3, 3, 2, 1, 2, 3, 4, 3, 2, 1],
      "Loudness": [6, 5, 3, 1, 0, -1, -2, -1, 0, 1, 0, -1, -2, 1, 3, 5, 6, 5, 4, 4],
      "Piano": [3, 2, 1, 0, 1, 2, 2, 3, 3, 2, 1, 2, 3, 3, 2, 1, 2, 2, 1, 1],
      "Pop": [-1, -1, 0, 2, 4, 4, 3, 0, -1, -2, -2, -1, 0, 1, 2, 3, 4, 3, 2, 1],
      "R&B": [3, 4, 4, 2, -1, -2, 1, 2, 1, 0, 1, 2, 3, 3, 2, 1, 2, 3, 3, 2],
      "Rock": [4, 3, 2, 1, -1, -2, -1, 0, 1, 2, 3, 3, 3, 2, 2, 3, 4, 4, 3, 3],
      "Vocal": [-2, -2, -1, 0, 2, 4, 4, 3, 2, 1, 0, 0, -1, -2, -2, -2, -1, 0, 0, 0],
      "Treble Booster": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 6, 6, 6, 6],
      "Treble Reducer": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, -2, -3, -4, -5, -6, -6, -6, -6, -6],
      "Speech": [-4, -3, -2, -1, 1, 3, 4, 4, 3, 2, 1, 0, -1, -2, -3, -4, -4, -4, -4, -4]
    };
  }

  renderFaders(container) {
    if (!container) return;
    container.innerHTML = "";

    this.frequencies.forEach((freq, idx) => {
      const faderItem = document.createElement("div");
      faderItem.className = "fader-item";

      const valSpan = document.createElement("span");
      valSpan.className = "fader-val";
      valSpan.id = `eqVal_${idx}`;
      valSpan.innerText = `${this.gains[idx] > 0 ? "+" : ""}${this.gains[idx].toFixed(1)}`;

      const trackContainer = document.createElement("div");
      trackContainer.className = "fader-track-container";

      const input = document.createElement("input");
      input.type = "range";
      input.className = "vertical-fader";
      input.min = "-12";
      input.max = "12";
      input.step = "0.5";
      input.value = this.gains[idx];
      input.dataset.band = idx;

      input.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        this.setBandGain(idx, val);
        valSpan.innerText = `${val > 0 ? "+" : ""}${val.toFixed(1)}`;
      });

      input.addEventListener("dblclick", () => {
        this.setBandGain(idx, 0.0);
        input.value = "0.0";
        valSpan.innerText = "0.0";
      });

      const freqSpan = document.createElement("span");
      freqSpan.className = "fader-freq";
      freqSpan.innerText = freq;

      trackContainer.appendChild(input);
      faderItem.appendChild(valSpan);
      faderItem.appendChild(trackContainer);
      faderItem.appendChild(freqSpan);

      container.appendChild(faderItem);
    });
  }

  setBandGain(band, gainDb) {
    this.gains[band] = gainDb;
    this.audioEngine.setNativeEQBand(band, gainDb);
  }

  applyPreset(presetName) {
    const presetGains = this.factoryPresets[presetName];
    if (presetGains) {
      presetGains.forEach((gain, idx) => {
        this.setBandGain(idx, gain);
        const input = document.querySelector(`.vertical-fader[data-band="${idx}"]`);
        const valSpan = document.getElementById(`eqVal_${idx}`);
        if (input) input.value = gain;
        if (valSpan) valSpan.innerText = `${gain > 0 ? "+" : ""}${gain.toFixed(1)}`;
      });
    }
  }

  toggleMaster(enabled) {
    this.masterEnabled = enabled;
    this.audioEngine.setNativeDSPEnabled(enabled);
  }

  toggleABMode() {
    this.abModeBypass = !this.abModeBypass;
    this.audioEngine.setNativeABMode(this.abModeBypass);
    return this.abModeBypass;
  }
}
