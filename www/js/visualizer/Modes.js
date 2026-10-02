/* ==========================================================================
   TJ VISUALIZER MODES — 60FPS POWERAMP-CLASS RENDERERS
   Modes:
   1. Neon Spectrum Bars with Gravity Peak Caps
   2. Milkdrop Cyber Radial Tunnel & Starfield
   3. Audiophile Circular HUD Oscilloscope
   4. Multi-Layer Glowing Neon Waveform
   ========================================================================== */

export class VisualizerModes {
  static peakCaps = new Array(64).fill(0);
  static peakHold = new Array(64).fill(0);
  static particles = [];
  static angle = 0;

  static initParticles(count = 80) {
    if (this.particles.length > 0) return;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
        z: Math.random() * 400 + 1,
        color: i % 2 === 0 ? "#06b6d4" : "#ec4899"
      });
    }
  }

  // 1. NEON SPECTRUM WITH GRAVITY PEAK CAPS (CLASSIC POWERAMP)
  static drawSpectrum(ctx, canvas, pcmData) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 48;
    const barW = Math.max(2, (w / bars) - 2);
    const gap = 2;

    for (let i = 0; i < bars; i++) {
      let val = 0.15;
      if (pcmData && pcmData.length > 0) {
        const idx = Math.floor((i / bars) * pcmData.length);
        val = Math.abs(pcmData[idx] || 0.05);
      } else {
        const t = performance.now() * 0.003;
        val = 0.2 + 0.55 * Math.abs(Math.sin(i * 0.22 + t) * Math.cos(i * 0.11 - t * 0.5));
      }

      val = Math.min(1.0, Math.max(0.04, val));
      const barH = val * (h * 0.78);
      const x = i * (barW + gap);
      const y = h - barH;

      // Peak Cap Gravity
      if (!this.peakCaps[i]) this.peakCaps[i] = 0;
      if (barH > this.peakCaps[i]) {
        this.peakCaps[i] = barH;
        this.peakHold[i] = 12;
      } else {
        if (this.peakHold[i] > 0) {
          this.peakHold[i]--;
        } else {
          this.peakCaps[i] = Math.max(0, this.peakCaps[i] - 2.5);
        }
      }

      // Bar Gradient
      const grad = ctx.createLinearGradient(0, y, 0, h);
      grad.addColorStop(0, "#06b6d4"); // Cyan top
      grad.addColorStop(0.5, "#ec4899"); // Magenta middle
      grad.addColorStop(1, "#8b5cf6"); // Purple bottom

      ctx.fillStyle = grad;
      ctx.shadowColor = "rgba(6, 182, 212, 0.4)";
      ctx.shadowBlur = 8;
      ctx.fillRect(x, y, barW, barH);

      // Draw Peak Cap
      const capY = h - this.peakCaps[i] - 3;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#06b6d4";
      ctx.shadowBlur = 6;
      ctx.fillRect(x, Math.max(0, capY), barW, 2.5);
    }
    ctx.shadowBlur = 0;
  }

  // 2. MILKDROP CYBER RADIAL TUNNEL & STARFIELD
  static drawMilkdrop(ctx, canvas, pcmData) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "rgba(10, 6, 20, 0.35)";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    this.initParticles(90);

    // Calculate energy from pcmData
    let energy = 0.5;
    if (pcmData && pcmData.length > 0) {
      let sum = 0;
      for (let i = 0; i < Math.min(32, pcmData.length); i++) sum += Math.abs(pcmData[i]);
      energy = (sum / 32) * 2.5;
    } else {
      energy = 0.5 + 0.3 * Math.sin(performance.now() * 0.004);
    }

    this.angle += 0.015 + energy * 0.02;

    // Warp Stars
    for (let p of this.particles) {
      p.z -= 2 + energy * 6;
      if (p.z <= 0) {
        p.z = 400;
        p.x = (Math.random() - 0.5) * 400;
        p.y = (Math.random() - 0.5) * 400;
      }
      const k = 250 / p.z;
      const px = cx + p.x * k;
      const py = cy + p.y * k;
      const sz = Math.max(1, (1 - p.z / 400) * 4);

      if (px >= 0 && px <= w && py >= 0 && py <= h) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Concentric Neon Pulsing Rings
    const baseRadius = 50 + energy * 40;
    const rings = 4;
    for (let r = 0; r < rings; r++) {
      const radius = baseRadius + r * 28;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.angle * (r % 2 === 0 ? 1 : -1));

      ctx.beginPath();
      const points = 16;
      for (let i = 0; i <= points; i++) {
        const theta = (i / points) * Math.PI * 2;
        const wave = Math.sin(theta * 6 + this.angle * 2) * (10 + energy * 15);
        const rad = radius + wave;
        const x = Math.cos(theta) * rad;
        const y = Math.sin(theta) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = r % 2 === 0 ? "#ec4899" : "#06b6d4";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 15;
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  // 3. AUDIOPHILE CIRCULAR HUD OSCILLOSCOPE
  static drawRadialHUD(ctx, canvas, pcmData) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(cx, cy) * 0.65;

    ctx.save();
    ctx.translate(cx, cy);
    this.angle += 0.008;
    ctx.rotate(this.angle);

    const points = 72;
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const theta = (i / points) * Math.PI * 2;
      let amp = 0.2;
      if (pcmData && pcmData.length > 0) {
        amp = Math.abs(pcmData[i % pcmData.length] || 0.1);
      } else {
        amp = 0.2 + 0.3 * Math.sin(i * 0.4 + performance.now() * 0.004);
      }
      const r = radius + amp * 55;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = "#06b6d4";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#06b6d4";
    ctx.shadowBlur = 12;
    ctx.stroke();

    // Spoke needles radiating outward
    for (let i = 0; i < points; i += 3) {
      const theta = (i / points) * Math.PI * 2;
      let val = 0.15;
      if (pcmData && pcmData.length > 0) val = Math.abs(pcmData[i % pcmData.length] || 0.1);
      const inner = radius - 8;
      const outer = radius + 10 + val * 45;

      ctx.beginPath();
      ctx.moveTo(Math.cos(theta) * inner, Math.sin(theta) * inner);
      ctx.lineTo(Math.cos(theta) * outer, Math.sin(theta) * outer);
      ctx.strokeStyle = "#8b5cf6";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
    ctx.shadowBlur = 0;
  }

  // 4. MULTI-LAYER GLOWING NEON WAVEFORM
  static drawWaveform(ctx, canvas, pcmData) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const points = pcmData ? pcmData.length : 120;
    const sliceW = w / points;

    // Layer 1: Background Ambient Glow
    ctx.beginPath();
    ctx.strokeStyle = "rgba(236, 72, 153, 0.4)";
    ctx.lineWidth = 6;
    for (let i = 0; i < points; i++) {
      const v = pcmData ? pcmData[i] : Math.sin(i * 0.15 + performance.now() * 0.003);
      const y = (v * h * 0.35) + (h / 2);
      const x = i * sliceW;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Layer 2: Sharp Forefront Cyan Beam
    ctx.beginPath();
    ctx.strokeStyle = "#06b6d4";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "#06b6d4";
    ctx.shadowBlur = 10;
    for (let i = 0; i < points; i++) {
      const v = pcmData ? pcmData[i] : Math.sin(i * 0.15 + performance.now() * 0.003);
      const y = (v * h * 0.35) + (h / 2);
      const x = i * sliceW;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}
