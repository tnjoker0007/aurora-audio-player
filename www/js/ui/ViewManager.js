/* ==========================================================================
   TJ VIEW MANAGER — POWERAMP NAVIGATION & BACK STACK HANDLER
   ========================================================================== */

export class ViewManager {
  constructor() {
    this.currentView = "nowplaying";
    this.historyStack = ["nowplaying"];
    this.initListeners();
  }

  initListeners() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.view;
        this.switchView(target);
      });
    });

    document.querySelectorAll(".btn-close-modal").forEach((btn) => {
      btn.addEventListener("click", () => {
        const modal = btn.closest(".modal-overlay");
        if (modal) modal.classList.remove("active");
      });
    });
  }

  switchView(viewId) {
    if (this.currentView === viewId) return;
    
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));

    const targetView = document.getElementById(`view-${viewId}`);
    const targetNav = document.querySelector(`.nav-item[data-view="${viewId}"]`);

    if (targetView) targetView.classList.add("active");
    if (targetNav) targetNav.classList.add("active");

    this.currentView = viewId;
    this.historyStack.push(viewId);
  }

  handleBack() {
    // 1. Close open modal if active
    const activeModal = document.querySelector(".modal-overlay.active");
    if (activeModal) {
      activeModal.classList.remove("active");
      return true;
    }

    // 2. Return from Library/EQ/More to Now Playing
    if (this.currentView !== "nowplaying") {
      this.switchView("nowplaying");
      return true;
    }

    // 3. At Now Playing -> allow Android back to minimize app
    return false;
  }
}
