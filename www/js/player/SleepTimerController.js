/* ==========================================================================
   TJ SLEEP TIMER CONTROLLER (Photo 5 & 6 Parity)
   ========================================================================== */

import { UIComponents } from "../ui/UIComponents.js";

export class SleepTimerController {
  constructor(audioEngine, playerController) {
    this.audioEngine = audioEngine;
    this.playerController = playerController;

    this.selectedMinutes = 30;
    this.remainingSeconds = 0;
    this.timerInterval = null;
    this.isActive = false;
    this.playLastSongToEnd = false;

    this.initElements();
  }

  initElements() {
    this.btnQuickTimer = document.getElementById("btnQuickTimer");
    this.modal = document.getElementById("modalSleepTimerBackdrop");
    this.headerTxt = document.getElementById("sleepTimerHeaderTxt");
    this.largeStatus = document.getElementById("sleepTimerStatusTitle");
    this.chkPlayToEnd = document.getElementById("chkSleepTimerPlayToEnd");
    this.btnDisable = document.getElementById("btnSleepDisable");
    this.btnCancel = document.getElementById("btnSleepCancel");
    this.btnOk = document.getElementById("btnSleepOk");
    this.dialDot = document.getElementById("sleepTimerDot");

    if (this.btnQuickTimer) {
      this.btnQuickTimer.addEventListener("click", () => this.openModal());
    }

    if (this.btnCancel && this.modal) {
      this.btnCancel.addEventListener("click", () => this.closeModal());
    }

    if (this.modal) {
      this.modal.addEventListener("click", (e) => {
        if (e.target === this.modal) this.closeModal();
      });
    }

    if (this.btnDisable) {
      this.btnDisable.addEventListener("click", () => {
        this.disableTimer();
        this.closeModal();
      });
    }

    if (this.btnOk) {
      this.btnOk.addEventListener("click", () => {
        this.startTimer(this.selectedMinutes, this.chkPlayToEnd ? this.chkPlayToEnd.checked : false);
        this.closeModal();
      });
    }

    // Duration chips
    const chips = document.querySelectorAll(".timer-chip");
    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        const mins = parseInt(chip.dataset.mins, 10);
        this.setDuration(mins);
      });
    });
  }

  setDuration(mins) {
    this.selectedMinutes = mins;
    if (this.headerTxt) {
      this.headerTxt.innerText = `Sleep Timer: ${mins} min`;
    }
    if (this.largeStatus) {
      this.largeStatus.innerText = `${mins} Minutes`;
    }
    // Update dial rotation
    if (this.dialDot) {
      const angle = (mins / 120) * 360;
      const rad = (angle - 90) * (Math.PI / 180);
      const r = 45; // radius
      const x = 55 + r * Math.cos(rad);
      const y = 55 + r * Math.sin(rad);
      this.dialDot.style.left = `${x - 4}px`;
      this.dialDot.style.top = `${y - 4}px`;
    }
  }

  openModal() {
    if (this.isActive) {
      const minsLeft = Math.ceil(this.remainingSeconds / 60);
      if (this.headerTxt) this.headerTxt.innerText = `Sleep Timer: ${minsLeft} min left`;
      if (this.largeStatus) this.largeStatus.innerText = `${minsLeft} Minutes Left`;
    } else {
      this.setDuration(this.selectedMinutes);
    }
    if (this.modal) this.modal.classList.add("open");
  }

  closeModal() {
    if (this.modal) this.modal.classList.remove("open");
  }

  startTimer(minutes, playToEnd) {
    this.clearInterval();
    this.selectedMinutes = minutes;
    this.remainingSeconds = minutes * 60;
    this.playLastSongToEnd = playToEnd;
    this.isActive = true;

    if (this.btnQuickTimer) {
      this.btnQuickTimer.classList.add("active-cyan");
    }

    UIComponents.showToast(`Sleep Timer: ${minutes} min${playToEnd ? " (plays last song to end)" : ""}`);

    this.timerInterval = setInterval(() => {
      this.remainingSeconds--;
      if (this.remainingSeconds <= 0) {
        this.onTimerExpired();
      }
    }, 1000);
  }

  disableTimer() {
    this.clearInterval();
    this.isActive = false;
    if (this.btnQuickTimer) {
      this.btnQuickTimer.classList.remove("active-cyan");
    }
    if (this.headerTxt) this.headerTxt.innerText = "Sleep Timer: disabled";
    if (this.largeStatus) this.largeStatus.innerText = "Disabled";
    UIComponents.showToast("Sleep Timer: Disabled");
  }

  clearInterval() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  onTimerExpired() {
    this.clearInterval();
    this.isActive = false;
    if (this.btnQuickTimer) {
      this.btnQuickTimer.classList.remove("active-cyan");
    }

    if (this.playLastSongToEnd) {
      UIComponents.showToast("Sleep timer: Playback will stop after this song");
      const onEnded = () => {
        this.audioEngine.pause();
        window.removeEventListener("tj-track-ended", onEnded);
        UIComponents.showToast("Sleep timer: Playback finished");
      };
      window.addEventListener("tj-track-ended", onEnded, { once: true });
    } else {
      // Smooth 3s fade-out
      this.fadeOutAndPause();
    }
  }

  async fadeOutAndPause() {
    try {
      const player = this.audioEngine.player;
      if (player && !player.paused) {
        const origVol = player.volume;
        const steps = 10;
        const interval = 250;
        for (let i = steps - 1; i >= 0; i--) {
          player.volume = (origVol * i) / steps;
          await new Promise((r) => setTimeout(r, interval));
        }
        this.audioEngine.pause();
        player.volume = origVol; // restore
      } else {
        this.audioEngine.pause();
      }
    } catch (e) {
      this.audioEngine.pause();
    }
    UIComponents.showToast("Sleep Timer: Playback paused");
  }
}
