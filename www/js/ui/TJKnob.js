/* ==========================================================================
   TJ KNOB COMPONENT — HARDWARE ROTARY CONTROL
   Supports 360-degree pointer-capture vertical dragging & double-tap reset
   ========================================================================== */

export class TJKnob {
  constructor(element, onChange) {
    this.element = element;
    this.onChange = onChange;
    
    this.min = parseFloat(element.dataset.min || 0);
    this.max = parseFloat(element.dataset.max || 100);
    this.val = parseFloat(element.dataset.val || 0);
    this.param = element.dataset.param;
    
    this.isDragging = false;
    this.startY = 0;
    this.startVal = 0;
    this.lastTap = 0;
    
    this.initDOM();
    this.bindEvents();
    this.render();
  }
  
  initDOM() {
    this.element.style.width = "40px";
    this.element.style.height = "40px";
    this.element.style.borderRadius = "50%";
    this.element.style.background = "radial-gradient(circle, #1a1532 60%, #0a0614 100%)";
    this.element.style.border = "2px solid #8b5cf6";
    this.element.style.boxShadow = "0 0 10px rgba(139, 92, 246, 0.3)";
    this.element.style.position = "relative";
    this.element.style.cursor = "pointer";
    this.element.style.touchAction = "none";
    
    this.indicator = document.createElement("div");
    this.indicator.style.position = "absolute";
    this.indicator.style.top = "4px";
    this.indicator.style.left = "calc(50% - 1.5px)";
    this.indicator.style.width = "3px";
    this.indicator.style.height = "12px";
    this.indicator.style.background = "#06b6d4";
    this.indicator.style.borderRadius = "2px";
    this.indicator.style.transformOrigin = "50% 16px";
    
    this.element.appendChild(this.indicator);
  }
  
  bindEvents() {
    this.element.addEventListener("pointerdown", (e) => {
      // Check double-tap reset
      const now = Date.now();
      if (now - this.lastTap < 300) {
        this.setValue(0);
        return;
      }
      this.lastTap = now;
      
      this.isDragging = true;
      this.startY = e.clientY;
      this.startVal = this.val;
      this.element.setPointerCapture(e.pointerId);
    });
    
    this.element.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dy = this.startY - e.clientY;
      const range = this.max - this.min;
      const delta = (dy / 150) * range;
      const newVal = Math.min(this.max, Math.max(this.min, this.startVal + delta));
      this.setValue(newVal);
    });
    
    this.element.addEventListener("pointerup", (e) => {
      if (this.isDragging) {
        this.isDragging = false;
        try { this.element.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    });
  }
  
  setValue(v) {
    this.val = Math.round(v * 10) / 10;
    this.render();
    if (this.onChange) this.onChange(this.param, this.val);
  }
  
  render() {
    const pct = (this.val - this.min) / (this.max - this.min);
    const deg = -135 + pct * 270;
    this.indicator.style.transform = `rotate(${deg}deg)`;
  }
}
