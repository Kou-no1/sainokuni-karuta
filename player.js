(() => {
  "use strict";

  const defaultSettings = {
    order: "random", speed: 1, gap: 5, repeatGap: 2, repeat: 2, auto: true, phraseGap: "normal"
  };

  function shuffled(cards) {
    const result = cards.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const other = Math.floor(Math.random() * (i + 1));
      [result[i], result[other]] = [result[other], result[i]];
    }
    return result;
  }

  class KarutaPlayer {
    static audioPath(card, phraseGap = "normal") {
      const folder = phraseGap === "short" || phraseGap === "long" ? phraseGap + "/" : "";
      return "audio/" + folder + encodeURIComponent(card.id) + ".mp3";
    }

    constructor(cards, onChange = () => {}) {
      this.cards = cards.slice();
      this.onChange = onChange;
      this.settings = { ...defaultSettings };
      this.audio = null;
      this.audioSource = null;
      this.generation = 0;
      this.timer = null;
      this.initializeRound();
    }

    initializeRound() {
      this.queue = this.settings.order === "random" ? shuffled(this.cards) : this.cards.slice();
      this.index = -1;
      this.status = "idle";
      this.repetition = 0;
      this.error = "";
      this.wait = null;
    }

    snapshot() {
      return {
        status: this.status,
        current: this.queue[this.index] || null,
        history: this.queue.slice(0, this.index + 1).reverse(),
        repetition: this.repetition,
        remainingSeconds: Math.ceil(this.remainingWait() / 1000),
        error: this.error
      };
    }

    notify() {
      this.onChange(this.snapshot());
    }

    configure(values = {}) {
      const previousOrder = this.settings.order;
      if (values.order === "random" || values.order === "kana") this.settings.order = values.order;
      if (["short", "normal", "long"].includes(values.phraseGap)) this.settings.phraseGap = values.phraseGap;
      if (typeof values.auto === "boolean") this.settings.auto = values.auto;
      if (Number.isFinite(values.speed)) this.settings.speed = Math.min(4, Math.max(0.25, values.speed));
      if (Number.isFinite(values.repeat)) this.settings.repeat = Math.max(1, Math.round(values.repeat));
      for (const key of ["gap", "repeatGap"]) {
        if (Number.isFinite(values[key])) this.settings[key] = Math.max(0, values[key]);
      }

      if (previousOrder !== this.settings.order) {
        const seen = this.queue.slice(0, this.index + 1);
        const remaining = this.cards.filter(card => !seen.includes(card));
        this.queue = seen.concat(this.settings.order === "random" ? shuffled(remaining) : remaining);
      }
      if (this.audio) this.audio.playbackRate = this.settings.speed;
      if (this.wait || this.status === "ready") {
        this.afterReading(this.status === "paused");
      } else {
        this.notify();
      }
    }

    toggle() {
      switch (this.status) {
        case "playing":
        case "waiting":
          this.pause();
          break;
        case "paused":
          if (this.wait) this.startWait();
          else this.playReading(true);
          break;
        case "error":
          this.playReading(false);
          break;
        case "finished":
          this.initializeRound();
          this.next();
          break;
        default:
          this.next();
      }
    }

    next() {
      if (this.index + 1 >= this.queue.length) {
        if (this.index < 0) {
          this.status = "finished";
          this.notify();
        }
        return;
      }
      this.index++;
      this.repetition = 1;
      this.playReading(false);
    }

    replay() {
      if (this.index < 0) return;
      this.repetition = 1;
      this.playReading(false);
    }

    reset() {
      this.cancelWork();
      this.initializeRound();
      this.notify();
    }

    cancelWork() {
      this.generation++;
      clearTimeout(this.timer);
      this.timer = null;
      if (this.audio) {
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.onpause = null;
        this.audio.pause();
      }
    }

    pause() {
      if (this.wait) {
        this.wait.remaining = this.remainingWait();
        this.wait.deadline = null;
      }
      this.cancelWork();
      this.status = "paused";
      this.notify();
    }

    playReading(resume) {
      this.cancelWork();
      this.wait = null;
      this.error = "";
      this.status = "playing";
      const generation = this.generation;
      const isCurrent = () => this.generation === generation && this.status === "playing";
      const failed = (reason) => {
        if (!isCurrent()) return;
        this.cancelWork();
        this.status = "error";
        this.error = reason?.name === "NotAllowedError"
          ? "端末が音声を一時停止しました。再生ボタンを押してください。"
          : "音声を再生できませんでした。もう一度再生してください。";
        this.notify();
      };

      try {
        // Keep one media element across all cards so a user's initial tap can
        // authorize subsequent reads on mobile browsers.
        const audio = this.audio || (this.audio = new Audio());
        const source = resume ? this.audioSource : KarutaPlayer.audioPath(this.queue[this.index], this.settings.phraseGap);
        if (this.audioSource !== source || audio.error) {
          audio.src = source;
          this.audioSource = source;
        } else if (!resume) {
          audio.currentTime = 0;
        }
        audio.defaultPlaybackRate = this.settings.speed;
        audio.playbackRate = this.settings.speed;
        audio.preservesPitch = true;
        audio.onended = () => {
          if (isCurrent() && audio.ended) this.afterReading();
        };
        audio.onerror = () => {
          if (audio.error) failed(audio.error);
        };
        audio.onpause = () => {
          if (isCurrent() && audio.paused && !audio.ended && !audio.error) this.pause();
        };
        const playback = audio.play();
        if (playback) playback.catch(failed);
      } catch (reason) {
        failed(reason);
        return;
      }
      this.notify();
    }

    remainingWait() {
      if (!this.wait) return 0;
      if (this.wait.deadline === null) return this.wait.remaining;
      return Math.max(0, this.wait.deadline - performance.now());
    }

    afterReading(paused = false) {
      const repeat = this.repetition < this.settings.repeat;
      const finished = !repeat && this.index + 1 >= this.queue.length;
      if (finished || (!repeat && !this.settings.auto)) {
        this.cancelWork();
        this.wait = null;
        this.status = finished ? "finished" : "ready";
        this.notify();
        return;
      }

      const kind = repeat ? "repeat" : "next";
      const duration = (repeat ? this.settings.repeatGap : this.settings.gap) * 1000;
      const elapsed = this.wait?.kind === kind ? this.wait.duration - this.remainingWait() : 0;
      this.cancelWork();
      this.wait = { kind, duration, remaining: Math.max(0, duration - elapsed), deadline: null };
      if (paused) {
        this.status = "paused";
        this.notify();
      } else {
        this.startWait();
      }
    }

    startWait() {
      this.status = "waiting";
      this.wait.deadline = performance.now() + this.wait.remaining;
      const generation = this.generation;
      const tick = () => {
        if (generation !== this.generation || this.status !== "waiting") return;
        const remaining = this.remainingWait();
        if (remaining <= 0) {
          if (this.wait.kind === "next") this.next();
          else {
            this.repetition++;
            this.playReading(false);
          }
          return;
        }
        this.timer = setTimeout(tick, remaining % 1000 || 1000);
        this.notify();
      };
      tick();
    }
  }

  window.KarutaPlayer = KarutaPlayer;
})();
