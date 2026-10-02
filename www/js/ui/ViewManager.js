/* ==========================================================================
   TJ VIEW MANAGER — POWERAMP V1013 DOCK & BACK STACK NAVIGATION
   Views: player, equalizer, library, search, settings
   ========================================================================== */

export class ViewManager {
  constructor() {
    this.currentView = "player";
    this.historyStack = ["player"];
    this.initListeners();
  }

  initListeners() {
    // 4 Cyan Dock Buttons
    const navLibrary = document.getElementById("navLibrary");
    if (navLibrary) {
      navLibrary.addEventListener("click", () => {
        if (this.currentView === "library") this.switchView("player");
        else this.switchView("library");
      });
    }

    const navEqualizer = document.getElementById("navEqualizer");
    if (navEqualizer) {
      navEqualizer.addEventListener("click", () => {
        if (this.currentView === "equalizer") this.switchView("player");
        else this.switchView("equalizer");
      });
    }

    const navSearch = document.getElementById("navSearch");
    if (navSearch) {
      navSearch.addEventListener("click", () => {
        if (this.currentView === "search") this.switchView("player");
        else this.switchView("search");
      });
    }

    const navMenu = document.getElementById("navMenu");
    if (navMenu) {
      navMenu.addEventListener("click", () => {
        this.openDrawer();
      });
    }

    // Mini-Player tap -> return to Player
    const dockMiniPlayer = document.getElementById("dockMiniPlayer");
    if (dockMiniPlayer) {
      dockMiniPlayer.addEventListener("click", (e) => {
        if (e.target.closest("#miniPlayBtn")) return; // handled by play controller
        this.switchView("player");
      });
    }

    // Menu Drawer Backdrop
    const drawerBackdrop = document.getElementById("menuDrawerBackdrop");
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener("click", (e) => {
        if (e.target === drawerBackdrop) {
          this.closeDrawer();
        }
      });
    }

    // Menu Options
    const menuOptSettings = document.getElementById("menuOptSettings");
    if (menuOptSettings) {
      menuOptSettings.addEventListener("click", () => {
        this.closeDrawer();
        this.switchView("settings");
      });
    }

    const menuOptEqualizer = document.getElementById("menuOptEqualizer");
    if (menuOptEqualizer) {
      menuOptEqualizer.addEventListener("click", () => {
        this.closeDrawer();
        this.switchView("equalizer");
      });
    }

    const menuOptHelp = document.getElementById("menuOptHelp");
    if (menuOptHelp) {
      menuOptHelp.addEventListener("click", () => {
        this.closeDrawer();
        this.switchView("settings");
      });
    }

    // Settings back / close
    const btnSettingsBack = document.getElementById("btnSettingsBack");
    const btnSettingsClose = document.getElementById("btnSettingsClose");
    if (btnSettingsBack) btnSettingsBack.addEventListener("click", () => {
      if (window.tjSettingsController && window.tjSettingsController.handleBack()) return;
      this.switchView("player");
    });
    if (btnSettingsClose) btnSettingsClose.addEventListener("click", () => {
      if (window.tjSettingsController && window.tjSettingsController.handleBack()) return;
      this.switchView("player");
    });

    // Presets modal backdrop
    const modalPresetBackdrop = document.getElementById("modalPresetBackdrop");
    const btnClosePresetModal = document.getElementById("btnClosePresetModal");
    if (btnClosePresetModal) {
      btnClosePresetModal.addEventListener("click", () => {
        if (modalPresetBackdrop) modalPresetBackdrop.classList.remove("open");
      });
    }
    if (modalPresetBackdrop) {
      modalPresetBackdrop.addEventListener("click", (e) => {
        if (e.target === modalPresetBackdrop) {
          modalPresetBackdrop.classList.remove("open");
        }
      });
    }
  }

  openDrawer() {
    const drawer = document.getElementById("menuDrawerBackdrop");
    if (drawer) drawer.classList.add("open");
  }

  closeDrawer() {
    const drawer = document.getElementById("menuDrawerBackdrop");
    if (drawer) drawer.classList.remove("open");
  }

  switchView(viewId) {
    const viewMap = {
      player: "viewPlayer",
      equalizer: "viewEqualizer",
      library: "viewLibrary",
      search: "viewSearch",
      settings: "viewSettings"
    };

    const targetElementId = viewMap[viewId] || "viewPlayer";

    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const target = document.getElementById(targetElementId);
    if (target) {
      target.classList.add("active");
    }

    this.currentView = viewId;
    this.historyStack.push(viewId);

    // Mini-Player visibility: Visible on all screens except main Player
    const dockMiniPlayer = document.getElementById("dockMiniPlayer");
    if (dockMiniPlayer) {
      dockMiniPlayer.style.display = viewId === "player" ? "none" : "flex";
    }
  }

  handleBack() {
    // 1. Close Menu Drawer if open
    const drawer = document.getElementById("menuDrawerBackdrop");
    if (drawer && drawer.classList.contains("open")) {
      drawer.classList.remove("open");
      return true;
    }

    // 2. Close Preset Modal if open
    const presetModal = document.getElementById("modalPresetBackdrop");
    if (presetModal && presetModal.classList.contains("open")) {
      presetModal.classList.remove("open");
      return true;
    }

    // 3. Close Sort Modal if open
    const sortModal = document.getElementById("modalSortBackdrop");
    if (sortModal && sortModal.classList.contains("open")) {
      sortModal.classList.remove("open");
      return true;
    }

    // 4. Close Visualizer Modal if open
    const visModal = document.getElementById("modalVisualizer");
    if (visModal && visModal.style.display !== "none") {
      visModal.style.display = "none";
      if (window.tjAudioVisualizer) window.tjAudioVisualizer.stop();
      return true;
    }

    // 4.5. If inside settings sub-page, return to main settings
    if (this.currentView === "settings" && window.tjSettingsController) {
      const handled = window.tjSettingsController.handleBack();
      if (handled) return true;
    }

    // 5. If in Library view, let LibraryManager handle back hierarchy
    if (this.currentView === "library" && window.tjLibraryManager) {
      const handled = window.tjLibraryManager.handleBack();
      if (handled) return true;
    }

    // 6. If on non-player view, return to Player
    if (this.currentView !== "player") {
      this.switchView("player");
      return true;
    }

    // Allow default Android minimize
    return false;
  }
}
