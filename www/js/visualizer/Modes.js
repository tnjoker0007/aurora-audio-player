/* ==========================================================================
   TJ VISUALIZER MODES — 60FPS CANVAS RENDERING ENGINES
   ========================================================================== */

export class VisualizerModes {
  static drawSpectrum(ctx, canvas, pcmData) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 48;
    const barW = w / bars;
    for (let i = 0; i < bars; i++) {
      const val = pcmData ? Math.abs(pcmData[i % pcmData.length] || 0.1) : (0.2 + 0.6 * Math.sin(i * 0.3));
      const barH = val * h * 0.8;
      const x = i * barW;
      const y = h - barH;

      const grad = ctx.createLinearGradient(0, y, 0, h);
      grad.addColorStop(0, "#06b6d4");
      grad.addColorStop(1, "#8b5cf6");
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y, barW - 4, barH);
    }
  }

  static drawWaveform(ctx, canvas, pcmData) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    ctx.strokeStyle = "#ec4899";
    ctx.lineWidth = 3;

    const points = pcmData ? pcmData.length : 100;
    const sliceW = w / points;
    let x = 0;

    for (let i = 0; i < points; i++) {
      const v = pcmData ? pcmData[i] : Math.sin(i * 0.1);
      const y = (v * h * 0.4) + (h / 2);

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceW;
    }

    ctx.stroke();
  }
}
