/* ==========================================================================
   ROUTE-AWARE PRESET MANAGER — AUTOMATIC DSP PRESET BINDING
   ========================================================================== */

export class RoutePresetManager {
  constructor(equalizer) {
    this.equalizer = equalizer;
    this.routeBindings = {
      "PHONE SPEAKER": "Loudness",
      "WIRED HEADPHONES": "Acoustic",
      "BLUETOOTH": "Pop",
      "USB DAC": "Flat",
      "HDMI": "Dance"
    };
    this.currentRoute = "PHONE SPEAKER";
  }

  handleRouteChange(routeCategory) {
    this.currentRoute = routeCategory;
    const boundPreset = this.routeBindings[routeCategory];
    if (boundPreset) {
      console.log(`[RoutePresetManager] Auto-applying preset "${boundPreset}" for route "${routeCategory}"`);
      this.equalizer.applyPreset(boundPreset);
    }
  }
}
