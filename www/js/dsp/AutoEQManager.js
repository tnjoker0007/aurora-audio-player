/* ==========================================================================
   AUTOEQ MANAGER — HEADPHONE EQUALIZATION CONTROLLER
   ========================================================================== */

import { AUTOEQ_PROFILES } from "./AutoEQProfiles.js";

export class AutoEQManager {
  constructor(equalizer) {
    this.equalizer = equalizer;
    this.profiles = AUTOEQ_PROFILES;
    this.activeProfile = null;
  }

  getProfiles(query = "") {
    if (!query) return this.profiles;
    const q = query.toLowerCase();
    return this.profiles.filter(p => p.name.toLowerCase().includes(q) || p.author.toLowerCase().includes(q));
  }

  applyProfile(profileName) {
    const p = this.profiles.find(item => item.name === profileName);
    if (!p) return false;

    this.activeProfile = p;
    p.gains.forEach((gain, idx) => {
      this.equalizer.setBandGain(idx, gain);
      const input = document.querySelector(`.vertical-fader[data-band="${idx}"]`);
      const valSpan = document.getElementById(`eqVal_${idx}`);
      if (input) input.value = gain;
      if (valSpan) valSpan.innerText = `${gain > 0 ? "+" : ""}${gain.toFixed(1)}`;
    });
    return true;
  }
}
