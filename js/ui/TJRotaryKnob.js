/* ==========================================================================
   TJ ROTARY KNOB COMPONENT — TRUE ANGULAR / CIRCULAR TRACKING
   Reference Fidelity: Poweramp v1013 Studio Hardware Aesthetic
   - Finger touches knob -> calculate touch angle via Math.atan2(dy, dx)
   - Track angular delta around knob center
   - Clockwise = increment, Counter-clockwise = decrement
   - Glowing SVG arc for Volume (#ffd600) and Tone/DSP (#00e5ff)
   - Inset tactile matte disc with perimeter indicator notch
   - Double-tap to reset to center/default
   ========================================================================== */

export class TJRotaryKnob {
  constructor(element, onChange) {
    this.element = element;
    this.onChange = onChange;

    this.min = parseFloat(element.dataset.min ?? 0);
    this.max = parseFloat(element.dataset.max ?? 100);
    this.val = parseFloat(element.dataset.val ?? (element.dataset.param === "tempo" ? 1 : 0));
    this.param = element.dataset.param || "param";
    this.unit = element.dataset.unit || "";
    this.defaultVal = parseFloat(element.dataset.default ?? (this.param === "tempo" ? 1 : 0));
    
    // Knobs sizes: large (140px - Volume), medium (68px - Bass/Treble/Balance/Stereo/Mix), small (56px - Reverb 6-grid, Tempo)
    this.sizeType = element.dataset.size || (this.param === "volume" ? "large" : (this.param === "bass" || this.param === "treble" || this.param === "mix" || this.param === "balance" || this.param === "stereo") ? "medium" : "small");
    this.diameter = this.sizeType === "large" ? 140 : (this.sizeType === "medium" ? 68 : 56);
    this.showArc = element.dataset.arc === "true" || this.param === "volume" || this.param === "mix" || this.param === "stereo";
    this.arcColor = element.dataset.arccolor || (this.param === "volume" ? "#ffea00" : "#00e5ff");

    // Rotation arc: -135deg (7:30 o'clock) to +135deg (4:30 o'clock) = 270deg sweep
    this.minAngle = -135;
    this.maxAngle = 135;
    this.totalAngleDeg = 270;
    this.totalAngleRad = this.totalAngleDeg * (Math.PI / 180);

    this.isDragging = false;
    this.lastAngle = 0;
    this.lastTap = 0;
    this.centerX = 0;
    this.centerY = 0;

    this.initDOM();
    this.bindEvents();
    this.render();
  }

  initDOM() {
    this.element.innerHTML = "";
    const extraMargin = this.showArc ? (this.sizeType === "large" ? 24 : (this.sizeType === "medium" ? 18 : 14)) : 0;
    const svgSize = this.diameter + extraMargin;
    this.element.style.width = `${svgSize}px`;
    this.element.style.height = `${svgSize}px`;
    this.element.style.position = "relative";
    this.element.style.cursor = "pointer";
    this.element.style.touchAction = "none";
    this.element.style.userSelect = "none";
    this.element.style.webkitUserSelect = "none";
    this.element.style.display = "flex";
    this.element.style.alignItems = "center";
    this.element.style.justifyContent = "center";
    this.element.style.margin = "0 auto";

    // SVG Circular Glow Arc Container
    if (this.showArc) {
      const strokeWidth = this.sizeType === "large" ? 6.5 : (this.sizeType === "medium" ? 5 : 3.8);
      const radius = this.diameter / 2 + (strokeWidth / 2) + 2.5;
      const circ = 2 * Math.PI * radius;
      this.arcCirc = circ;
      this.arcRadius = radius;

      this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.svg.setAttribute("width", `${svgSize}`);
      this.svg.setAttribute("height", `${svgSize}`);
      this.svg.style.position = "absolute";
      this.svg.style.top = "0";
      this.svg.style.left = "0";
      this.svg.style.pointerEvents = "none";
      this.svg.style.transform = "rotate(135deg)"; // start at 7:30 o'clock

      // Background Track Ring
      const bgTrack = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      bgTrack.setAttribute("cx", `${svgSize / 2}`);
      bgTrack.setAttribute("cy", `${svgSize / 2}`);
      bgTrack.setAttribute("r", `${radius}`);
      bgTrack.setAttribute("fill", "none");
      bgTrack.setAttribute("stroke", "rgba(255, 255, 255, 0.08)");
      bgTrack.setAttribute("stroke-width", `${strokeWidth}`);
      bgTrack.setAttribute("stroke-dasharray", `${(270 / 360) * circ} ${circ}`);
      bgTrack.setAttribute("stroke-linecap", "round");
      this.svg.appendChild(bgTrack);

      // Active Value Arc
      this.arcPath = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      this.arcPath.setAttribute("cx", `${svgSize / 2}`);
      this.arcPath.setAttribute("cy", `${svgSize / 2}`);
      this.arcPath.setAttribute("r", `${radius}`);
      this.arcPath.setAttribute("fill", "none");
      this.arcPath.setAttribute("stroke", this.arcColor);
      this.arcPath.setAttribute("stroke-width", `${strokeWidth}`);
      this.arcPath.setAttribute("stroke-linecap", "round");
      this.arcPath.style.filter = `drop-shadow(0 0 8px ${this.arcColor})`;
      this.svg.appendChild(this.arcPath);

      this.element.appendChild(this.svg);
    }

    // Rotary Tactile Disc (Solid Poweramp Matte Hardware Disc)
    this.disc = document.createElement("div");
    this.disc.className = "tj-knob-disc";
    this.disc.style.width = `${this.diameter}px`;
    this.disc.style.height = `${this.diameter}px`;
    this.disc.style.borderRadius = "50%";
    this.disc.style.background = "radial-gradient(circle at 45% 40%, #2f3138 0%, #23252a 75%, #191a1e 100%)";
    this.disc.style.border = "1.5px solid rgba(255, 255, 255, 0.12)";
    this.disc.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.8), inset 0 1px 2px rgba(255, 255, 255, 0.18), inset 0 -3px 6px rgba(0, 0, 0, 0.8)";
    this.disc.style.position = "relative";
    this.disc.style.pointerEvents = "none";
    this.disc.style.display = "flex";
    this.disc.style.alignItems = "center";
    this.disc.style.justifyContent = "center";
    this.disc.style.transition = "border-color 0.15s, box-shadow 0.15s";

    // Indicator Notch / Tick Line (Rotates with value)
    this.indicator = document.createElement("div");
    this.indicator.className = "tj-knob-notch";
    this.indicator.style.position = "absolute";
    const notchHeight = this.sizeType === "large" ? "18px" : (this.sizeType === "medium" ? "14px" : "11px");
    const notchWidth = this.sizeType === "large" ? "4px" : (this.sizeType === "medium" ? "3.5px" : "3px");
    const notchOffset = this.sizeType === "large" ? "8px" : (this.sizeType === "medium" ? "6px" : "5px");
    this.indicator.style.top = notchOffset;
    this.indicator.style.left = `calc(50% - ${parseFloat(notchWidth) / 2}px)`;
    this.indicator.style.width = notchWidth;
    this.indicator.style.height = notchHeight;
    this.indicator.style.background = "#ffffff";
    this.indicator.style.borderRadius = "2px";
    this.indicator.style.boxShadow = "0 0 6px rgba(255, 255, 255, 0.9)";
    this.indicator.style.transformOrigin = `50% ${this.diameter / 2 - parseFloat(notchOffset)}px`;
    this.indicator.style.pointerEvents = "none";

    this.disc.appendChild(this.indicator);
    this.element.appendChild(this.disc);
  }

  bindEvents() {
    this.element.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();

      const now = Date.now();
      if (now - this.lastTap < 300) {
        this.setValue(this.defaultVal);
        this.lastTap = 0;
        return;
      }
      this.lastTap = now;

      const rect = this.element.getBoundingClientRect();
      this.centerX = rect.left + rect.width / 2;
      this.centerY = rect.top + rect.height / 2;

      this.lastAngle = Math.atan2(e.clientY - this.centerY, e.clientX - this.centerX);
      this.isDragging = true;

      this.disc.style.borderColor = this.arcColor || "#00e5ff";
      this.disc.style.boxShadow = `0 6px 20px rgba(0, 0, 0, 0.8), 0 0 12px ${this.arcColor || "#00e5ff"}44`;

      try {
        this.element.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    this.element.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      e.preventDefault();

      const currentAngle = Math.atan2(e.clientY - this.centerY, e.clientX - this.centerX);

      let deltaAngle = currentAngle - this.lastAngle;
      while (deltaAngle > Math.PI) deltaAngle -= 2 * Math.PI;
      while (deltaAngle < -Math.PI) deltaAngle += 2 * Math.PI;
      this.lastAngle = currentAngle;

      const sensitivity = 1.35;
      const valueRange = this.max - this.min;
      const deltaVal = (deltaAngle / this.totalAngleRad) * valueRange * sensitivity;

      const newVal = Math.min(this.max, Math.max(this.min, this.val + deltaVal));
      this.setValue(newVal);
    });

    const endDrag = (e) => {
      if (this.isDragging) {
        this.isDragging = false;
        this.disc.style.borderColor = "rgba(255, 255, 255, 0.12)";
        this.disc.style.boxShadow = "0 6px 16px rgba(0, 0, 0, 0.6), inset 0 1px 2px rgba(255, 255, 255, 0.12), inset 0 -2px 4px rgba(0, 0, 0, 0.8)";
        try {
          this.element.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
    };

    this.element.addEventListener("pointerup", endDrag);
    this.element.addEventListener("pointercancel", endDrag);
  }

  setValue(v) {
    if (this.param === "tempo") {
      this.val = Math.round(v * 100) / 100;
    } else if (this.param === "volume" || this.param === "stereo" || this.param === "bass" || this.param === "treble") {
      this.val = Math.round(v);
    } else {
      this.val = Math.round(v * 100) / 100;
    }
    this.render();
    if (this.onChange) {
      this.onChange(this.param, this.val);
    }
  }

  render() {
    const pct = Math.max(0, Math.min(1, (this.val - this.min) / (this.max - this.min)));
    const angleDeg = this.minAngle + pct * this.totalAngleDeg;
    this.indicator.style.transform = `rotate(${angleDeg}deg)`;

    // Update glowing active arc
    if (this.arcPath && this.arcCirc) {
      const activeArcLength = pct * (270 / 360) * this.arcCirc;
      this.arcPath.setAttribute("stroke-dasharray", `${activeArcLength} ${this.arcCirc}`);
    }

    // Dynamic color tint for indicator notch
    if (this.param === "volume") {
      this.indicator.style.background = "#ffffff";
    } else if (this.param === "bass" || this.param === "treble" || this.param === "balance") {
      this.indicator.style.background = this.val !== 0 ? "#00e5ff" : "#ffffff";
    }
  }

  getValue() {
    return this.val;
  }
}
