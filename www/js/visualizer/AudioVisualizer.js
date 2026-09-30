/* ==========================================================================
   TJ AUDIO VISUALIZER CONTROLLER
   ========================================================================== */

import { VisualizerModes } from "./Modes.js";

export class AudioVisualizer {
  constructor(audioEngine) {
    this.audioEngine = audioEngine;
    this.canvas = null;
    this.ctx = null;
    this.mode = "spectrum"; // "spectrum" | "waveform"
    this.animId = null;
  }

  setCanvas(canvas) {
    this.canvas = canvas;
    if (canvas) {
      this.ctx = canvas.getContext("2d");
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * (window.devicePixelRatio || 1);
      canvas.height = rect.height * (window.devicePixelRatio || 1);
    }
  }

  start() {
    this.stop();
    const render = async () => {
      if (this.canvas && this.ctx) {
        let pcmData = null;
        if (this.audioEngine.isCapacitor && this.audioEngine.plugin) {
          try {
            const res = await this.audioEngine.plugin.getNativeAnalyserData();
            if (res && res.waveform) pcmData = res.waveform;
          } catch (_) {}
        }
        if (this.mode === "spectrum") {
          VisualizerModes.drawSpectrum(this.ctx, this.canvas, pcmData);
        } else {
          VisualizerModes.drawWaveform(this.ctx, this.canvas, pcmData);
        }
      }
      this.animId = requestAnimationFrame(render);
    };
    this.animId = requestAnimationFrame(render);
  }

  stop() {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }
}
