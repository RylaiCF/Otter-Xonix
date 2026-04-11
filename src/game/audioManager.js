const AUDIO_ENABLED_KEY = 'audioEnabled';
const AUDIO_MANAGER_KEY = '__otterXonixAudioManager';

const SOUND_CUES = {
  menuSelect: {
    cooldownMs: 90,
    tones: [
      { wave: 'square', startHz: 420, endHz: 640, durationMs: 78, volume: 0.028 },
    ],
  },
  gameStart: {
    cooldownMs: 320,
    tones: [
      { wave: 'square', startHz: 392, endHz: 392, durationMs: 64, delayMs: 0, volume: 0.024 },
      { wave: 'square', startHz: 523, endHz: 523, durationMs: 74, delayMs: 68, volume: 0.026 },
      { wave: 'triangle', startHz: 659, endHz: 784, durationMs: 146, delayMs: 152, volume: 0.024 },
    ],
  },
  captureSuccess: {
    cooldownMs: 140,
    tones: [
      { wave: 'triangle', startHz: 620, endHz: 840, durationMs: 82, delayMs: 0, volume: 0.022 },
      { wave: 'square', startHz: 880, endHz: 1120, durationMs: 58, delayMs: 54, volume: 0.02 },
    ],
  },
  lifeLost: {
    cooldownMs: 340,
    tones: [
      { wave: 'square', startHz: 420, endHz: 220, durationMs: 170, delayMs: 0, volume: 0.026 },
      { wave: 'triangle', startHz: 220, endHz: 132, durationMs: 220, delayMs: 124, volume: 0.02 },
    ],
  },
  levelComplete: {
    cooldownMs: 900,
    tones: [
      { wave: 'square', startHz: 523, endHz: 523, durationMs: 76, delayMs: 0, volume: 0.022 },
      { wave: 'square', startHz: 659, endHz: 659, durationMs: 82, delayMs: 76, volume: 0.024 },
      { wave: 'triangle', startHz: 784, endHz: 988, durationMs: 210, delayMs: 166, volume: 0.024 },
    ],
  },
  gameOver: {
    cooldownMs: 1200,
    tones: [
      { wave: 'square', startHz: 392, endHz: 350, durationMs: 100, delayMs: 0, volume: 0.022 },
      { wave: 'square', startHz: 330, endHz: 294, durationMs: 116, delayMs: 100, volume: 0.022 },
      { wave: 'triangle', startHz: 262, endHz: 156, durationMs: 280, delayMs: 220, volume: 0.022 },
    ],
  },
  victory: {
    cooldownMs: 1600,
    tones: [
      { wave: 'square', startHz: 523, endHz: 523, durationMs: 72, delayMs: 0, volume: 0.022 },
      { wave: 'square', startHz: 659, endHz: 659, durationMs: 80, delayMs: 70, volume: 0.023 },
      { wave: 'square', startHz: 784, endHz: 784, durationMs: 92, delayMs: 146, volume: 0.024 },
      { wave: 'triangle', startHz: 1047, endHz: 1318, durationMs: 260, delayMs: 234, volume: 0.024 },
    ],
  },
};

export function getAudioController(game) {
  if (game[AUDIO_MANAGER_KEY]) {
    return game[AUDIO_MANAGER_KEY];
  }

  ensureAudioRegistry(game);

  const controller = {
    context: null,
    contextUnavailable: false,
    game,
    lastPlayedAt: new Map(),

    ensureContext() {
      if (this.context || this.contextUnavailable || typeof window === 'undefined') {
        return this.context;
      }

      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;

      if (!AudioContextClass) {
        this.contextUnavailable = true;
        return null;
      }

      try {
        this.context = new AudioContextClass();
      } catch {
        this.contextUnavailable = true;
        this.context = null;
      }

      return this.context;
    },

    isEnabled() {
      ensureAudioRegistry(this.game);
      return this.game.registry.get(AUDIO_ENABLED_KEY);
    },

    setEnabled(enabled) {
      this.game.registry.set(AUDIO_ENABLED_KEY, Boolean(enabled));

      if (enabled) {
        this.resume();
      }

      return this.isEnabled();
    },

    toggleEnabled() {
      return this.setEnabled(!this.isEnabled());
    },

    resume() {
      const context = this.ensureContext();

      if (!context || context.state !== 'suspended') {
        return Promise.resolve(Boolean(context));
      }

      return context.resume().then(() => true).catch(() => false);
    },

    play(cueName, options = {}) {
      const cue = SOUND_CUES[cueName];

      if (!cue) {
        return false;
      }

      if (!options.force && !this.isEnabled()) {
        return false;
      }

      if (!this.canPlayCue(cueName, cue.cooldownMs)) {
        return false;
      }

      const context = this.ensureContext();

      if (!context || context.state === 'closed') {
        return false;
      }

      if (context.state === 'suspended') {
        if (options.allowDeferred === false) {
          return false;
        }

        context.resume().then(() => {
          this.play(cueName, { ...options, allowDeferred: false });
        }).catch(() => {});
        return false;
      }

      const startTime = context.currentTime + 0.01;

      cue.tones.forEach((tone) => {
        scheduleTone(context, startTime, tone);
      });
      this.lastPlayedAt.set(cueName, getNowMs());

      return true;
    },

    canPlayCue(cueName, cooldownMs = 0) {
      const lastPlayedAt = this.lastPlayedAt.get(cueName);

      if (!lastPlayedAt) {
        return true;
      }

      return getNowMs() - lastPlayedAt >= cooldownMs;
    },
  };

  game[AUDIO_MANAGER_KEY] = controller;
  game.events?.once('destroy', () => {
    controller.context?.close?.().catch?.(() => {});
    delete game[AUDIO_MANAGER_KEY];
  });

  return controller;
}

export function isSoundEnabled(game) {
  return getAudioController(game).isEnabled();
}

export function toggleSoundEnabled(game) {
  return getAudioController(game).toggleEnabled();
}

export function resumeAudio(game) {
  return getAudioController(game).resume();
}

export function playSoundCue(game, cueName, options) {
  return getAudioController(game).play(cueName, options);
}

function ensureAudioRegistry(game) {
  if (typeof game.registry.get(AUDIO_ENABLED_KEY) === 'boolean') {
    return;
  }

  game.registry.set(AUDIO_ENABLED_KEY, true);
}

function scheduleTone(context, baseStartTime, tone) {
  const durationSeconds = Math.max((tone.durationMs ?? 90) / 1000, 0.03);
  const delaySeconds = Math.max((tone.delayMs ?? 0) / 1000, 0);
  const startTime = baseStartTime + delaySeconds;
  const endTime = startTime + durationSeconds;
  const peakVolume = Math.max(tone.volume ?? 0.02, 0.001);
  const attackTime = Math.min(durationSeconds * 0.28, 0.024);
  const releaseTime = Math.min(durationSeconds * 0.45, 0.09);
  const sustainUntil = Math.max(startTime + attackTime, endTime - releaseTime);
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = tone.wave ?? 'square';
  oscillator.frequency.setValueAtTime(Math.max(tone.startHz ?? 440, 1), startTime);

  if (Number.isFinite(tone.endHz) && tone.endHz !== tone.startHz) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(tone.endHz, 1), endTime);
  }

  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(peakVolume, startTime + attackTime);
  gainNode.gain.setValueAtTime(peakVolume, sustainUntil);
  gainNode.gain.linearRampToValueAtTime(0.0001, endTime);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(endTime + 0.02);
  oscillator.addEventListener('ended', () => {
    oscillator.disconnect();
    gainNode.disconnect();
  });
}

function getNowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }

  return Date.now();
}
