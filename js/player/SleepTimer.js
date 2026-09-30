/* ==========================================================================
   TJ SLEEP TIMER — COUNTDOWN CONTROLLER
   ========================================================================== */

export class SleepTimer {
  constructor(audioEngine) {
    this.audioEngine = audioEngine;
    this.timerId = null;
    this.remainingSeconds = 0;
  }

  startTimer(minutes, onTick, onComplete) {
    this.cancelTimer();
    this.remainingSeconds = minutes * 60;

    this.timerId = setInterval(() => {
      this.remainingSeconds--;
      if (onTick) onTick(this.remainingSeconds);

      if (this.remainingSeconds <= 0) {
        this.cancelTimer();
        this.audioEngine.pause();
        if (onComplete) onComplete();
      }
    }, 1000);
  }

  cancelTimer() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.remainingSeconds = 0;
  }
}
