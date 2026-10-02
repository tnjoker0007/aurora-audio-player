/* ==========================================================================
   TJ AUDIO VISUALIZER CONTROLLER
   Manages 60FPS loop, multi-mode transitions, and native audio analyser hook
   ========================================================================== */

import { VisualizerModes } from "./Modes.js";

export class AudioVisualizer {
  constructor(audioEngine) {
    this.audioEngine = audioEngine;
    this.canvas = null;
    this.ctx = null;
    this.modes = ["spectrum", "milkdrop", "radial", "waveform"];
    this.modeIndex = 0;
    this.animId = null;
    this.isRunning = false;
  }

  get currentMode() {
    return this.modes[this.modeIndex];
  }

  get modeDisplayName() {
    const map = {
      spectrum: "Neon Spectrum Bars (Peak Caps)",
      milkdrop: "Milkdrop Cyber Tunnel",
      radial: "Audiophile Circular HUD",
      waveform: "Glowing Neon Waveform"
    };
    return map[this.currentMode] || "Neon Spectrum";
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % this.modes.length;
    return this.modeDisplayName;
  }

  nextMode() {
    return this.cycleMode();
  }

  setMode(modeName) {
    const idx = this.modes.indexOf(modeName);
    if (idx !== -1) this.modeIndex = idx;
  }

  setCanvas(canvas) {
    this.canvas = canvas;
    if (canvas) {
      this.ctx = canvas.getContext("2d");
      this.resize();
    }
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = (rect.width || 320) * dpr;
    this.canvas.height = (rect.height || 240) * dpr;
  }

  start() {
    this.stop();
    this.isRunning = true;

    const render = async () => {
      if (!this.isRunning) return;

      if (this.canvas && this.ctx) {
        let pcmData = null;
        if (this.audioEngine && this.audioEngine.isCapacitor && this.audioEngine.plugin) {
          try {
            const res = await this.audioEngine.plugin.getNativeAnalyserData();
            if (res && res.waveform) pcmData = res.waveform;
          } catch (_) {}
        }

        switch (this.currentMode) {
          case "spectrum":
            VisualizerModes.drawSpectrum(this.ctx, this.canvas, pcmData);
            break;
          case "milkdrop":
            VisualizerModes.drawMilkdrop(this.ctx, this.canvas, pcmData);
            break;
          case "radial":
            VisualizerModes.drawRadialHUD(this.ctx, this.canvas, pcmData);
            break;
          case "waveform":
            VisualizerModes.drawWaveform(this.ctx, this.canvas, pcmData);
            break;
          default:
            VisualizerModes.drawSpectrum(this.ctx, this.canvas, pcmData);
        }
      }
      this.animId = requestAnimationFrame(render);
    };

    this.animId = requestAnimationFrame(render);
  }

  stop() {
    this.isRunning = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}
