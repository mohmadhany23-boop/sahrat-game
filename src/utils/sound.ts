import { getSoundEnabled } from '../engine/storage';

type KingAudioRole = 'الملك' | 'الظابط' | 'الحرامي' | 'الجلاد';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled: boolean = getSoundEnabled();

  private getContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.85, this.ctx.currentTime);
      master.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.masterGain = master;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.masterGain ? { ctx: this.ctx, out: this.masterGain } : null;
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    opts: {
      freq: number;
      endFreq?: number;
      type?: OscillatorType;
      startTime: number;
      duration: number;
      gain: number;
      attack?: number;
      filterFreq?: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.endFreq),
        opts.startTime + opts.duration
      );
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq ?? 2800, opts.startTime);
    filter.Q.setValueAtTime(0.7, opts.startTime);

    const attack = opts.attack ?? 0.008;
    amp.gain.setValueAtTime(0.0001, opts.startTime);
    amp.gain.linearRampToValueAtTime(opts.gain, opts.startTime + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    osc.connect(filter);
    filter.connect(amp);
    amp.connect(out);

    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.02);
  }

  private playFilteredNoise(
    ctx: AudioContext,
    out: AudioNode,
    opts: {
      startTime: number;
      duration: number;
      gain: number;
      filterType?: BiquadFilterType;
      startFreq: number;
      endFreq: number;
      q?: number;
    }
  ): void {
    const sampleLength = Math.max(1, Math.floor(ctx.sampleRate * opts.duration));
    const buffer = ctx.createBuffer(1, sampleLength, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleLength; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.startFreq, opts.startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.endFreq),
      opts.startTime + opts.duration
    );
    filter.Q.setValueAtTime(opts.q ?? 1.2, opts.startTime);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, opts.startTime);
    amp.gain.linearRampToValueAtTime(opts.gain, opts.startTime + Math.min(0.02, opts.duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    source.connect(filter);
    filter.connect(amp);
    amp.connect(out);

    source.start(opts.startTime);
    source.stop(opts.startTime + opts.duration + 0.02);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  // Soft marimba/wood UI click
  playClick(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    this.playTone(ctx, out, {
      freq: 560,
      endFreq: 340,
      type: 'sine',
      startTime: now,
      duration: 0.055,
      gain: 0.09,
      attack: 0.004,
      filterFreq: 1800,
    });
    this.playTone(ctx, out, {
      freq: 1120,
      endFreq: 680,
      type: 'triangle',
      startTime: now,
      duration: 0.035,
      gain: 0.035,
      attack: 0.003,
      filterFreq: 2200,
    });
  }

  // Airy screen / pass transition
  playWhoosh(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, out, {
      startTime: now,
      duration: 0.18,
      gain: 0.07,
      filterType: 'bandpass',
      startFreq: 450,
      endFreq: 1650,
      q: 1.4,
    });
  }

  // Warm bell shimmer when revealing secret word/card
  playReveal(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 987.77]; // Cmaj7 warm arpeggio
    chord.forEach((freq, idx) => {
      this.playTone(ctx, out, {
        freq,
        type: 'sine',
        startTime: now + idx * 0.045,
        duration: 0.34,
        gain: 0.075,
        attack: 0.01,
        filterFreq: 3200,
      });
    });
    this.vibrate(14);
  }

  // Intriguing stealth chord when someone sees they are the Spy
  playSpySecret(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const notes = [146.83, 220, 261.63, 329.63]; // Dm9 warm mysterious swell
    notes.forEach((freq, idx) => {
      this.playTone(ctx, out, {
        freq,
        type: idx === 0 ? 'triangle' : 'sine',
        startTime: now + idx * 0.055,
        duration: 0.52,
        gain: idx === 0 ? 0.11 : 0.065,
        attack: 0.025,
        filterFreq: 1900,
      });
    });
    this.vibrate([18, 25, 18]);
  }

  // Smooth lock sound when hiding secret card before passing phone
  playHide(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    this.playTone(ctx, out, {
      freq: 440,
      endFreq: 261.63,
      type: 'sine',
      startTime: now,
      duration: 0.14,
      gain: 0.08,
      attack: 0.006,
      filterFreq: 1600,
    });
    this.playFilteredNoise(ctx, out, {
      startTime: now,
      duration: 0.1,
      gain: 0.04,
      filterType: 'lowpass',
      startFreq: 1200,
      endFreq: 380,
    });
  }

  // Character-specific stingers for King & Thief
  playRoleReveal(role: KingAudioRole): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;

    if (role === 'الملك') {
      [392, 587.33, 783.99].forEach((freq, i) => {
        this.playTone(ctx, out, {
          freq,
          type: 'triangle',
          startTime: now + i * 0.075,
          duration: 0.36,
          gain: 0.1,
          attack: 0.012,
          filterFreq: 2400,
        });
      });
      this.vibrate([20, 30, 35]);
    } else if (role === 'الظابط') {
      [440, 659.25].forEach((freq, i) => {
        this.playTone(ctx, out, {
          freq,
          type: 'sine',
          startTime: now + i * 0.08,
          duration: 0.28,
          gain: 0.1,
          attack: 0.008,
          filterFreq: 2600,
        });
      });
      this.vibrate(22);
    } else if (role === 'الحرامي') {
      [261.63, 311.13, 369.99].forEach((freq, i) => {
        this.playTone(ctx, out, {
          freq,
          type: 'triangle',
          startTime: now + i * 0.065,
          duration: 0.22,
          gain: 0.085,
          attack: 0.008,
          filterFreq: 1700,
        });
      });
      this.vibrate([15, 25, 15]);
    } else {
      // الجلاد
      this.playTone(ctx, out, {
        freq: 130.81,
        endFreq: 98,
        type: 'triangle',
        startTime: now,
        duration: 0.38,
        gain: 0.14,
        attack: 0.01,
        filterFreq: 900,
      });
      this.playTone(ctx, out, {
        freq: 196,
        type: 'sine',
        startTime: now + 0.04,
        duration: 0.3,
        gain: 0.08,
        attack: 0.01,
        filterFreq: 1400,
      });
      this.vibrate(30);
    }
  }

  // Warm wooden courtroom gavel double knock
  playGavel(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    [0, 0.19].forEach((offset) => {
      this.playTone(ctx, out, {
        freq: 185,
        endFreq: 72,
        type: 'triangle',
        startTime: now + offset,
        duration: 0.14,
        gain: 0.18,
        attack: 0.004,
        filterFreq: 1100,
      });
      this.playFilteredNoise(ctx, out, {
        startTime: now + offset,
        duration: 0.05,
        gain: 0.09,
        filterType: 'bandpass',
        startFreq: 950,
        endFreq: 420,
        q: 1.5,
      });
    });
    this.vibrate([25, 60, 30]);
  }

  // Punchy strong slap on back of hand (سخن)
  playStrikeHot(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    this.playTone(ctx, out, {
      freq: 210,
      endFreq: 54,
      type: 'triangle',
      startTime: now,
      duration: 0.16,
      gain: 0.24,
      attack: 0.003,
      filterFreq: 1200,
    });
    this.playFilteredNoise(ctx, out, {
      startTime: now,
      duration: 0.085,
      gain: 0.2,
      filterType: 'bandpass',
      startFreq: 1900,
      endFreq: 550,
      q: 1.1,
    });
    this.vibrate([45, 20, 55]);
  }

  // Lighter, softer tap on back of hand (بارد)
  playStrikeCold(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    this.playTone(ctx, out, {
      freq: 520,
      endFreq: 280,
      type: 'sine',
      startTime: now,
      duration: 0.085,
      gain: 0.11,
      attack: 0.004,
      filterFreq: 1900,
    });
    this.playFilteredNoise(ctx, out, {
      startTime: now,
      duration: 0.035,
      gain: 0.055,
      filterType: 'bandpass',
      startFreq: 1400,
      endFreq: 900,
      q: 1.8,
    });
    this.vibrate(15);
  }

  // Warm heartbeat + wood rim tick (no harsh old-school square buzzer)
  playTick(pitchMultiplier: number = 1): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const ratio = Math.max(0.7, Math.min(2, pitchMultiplier));
    // Soft low heartbeat pulse
    this.playTone(ctx, out, {
      freq: 135 * ratio,
      endFreq: 68 * ratio,
      type: 'sine',
      startTime: now,
      duration: 0.08,
      gain: 0.085,
      attack: 0.004,
      filterFreq: 600 * ratio,
    });
    // Gentle wood rim click
    this.playTone(ctx, out, {
      freq: 740 * ratio,
      endFreq: 420 * ratio,
      type: 'triangle',
      startTime: now,
      duration: 0.035,
      gain: 0.04,
      attack: 0.002,
      filterFreq: 1700,
    });
  }

  // Rich cinematic warm bomb boom + playful spring tail
  playBoom(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;

    // Deep sub impact
    this.playTone(ctx, out, {
      freq: 125,
      endFreq: 28,
      type: 'sine',
      startTime: now,
      duration: 0.72,
      gain: 0.34,
      attack: 0.005,
      filterFreq: 420,
    });
    this.playTone(ctx, out, {
      freq: 180,
      endFreq: 42,
      type: 'triangle',
      startTime: now,
      duration: 0.45,
      gain: 0.2,
      attack: 0.004,
      filterFreq: 650,
    });
    // Warm filtered blast rumble (not harsh white noise)
    this.playFilteredNoise(ctx, out, {
      startTime: now,
      duration: 0.62,
      gain: 0.24,
      filterType: 'lowpass',
      startFreq: 1400,
      endFreq: 140,
      q: 0.8,
    });
    this.vibrate([120, 40, 180]);
  }

  // Noir vibraphone chord for Detective new clue stage
  playMysteryClue(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const notes = [329.63, 392.0, 493.88, 587.33]; // Em7
    notes.forEach((freq, idx) => {
      this.playTone(ctx, out, {
        freq,
        type: 'sine',
        startTime: now + idx * 0.065,
        duration: 0.48,
        gain: 0.075,
        attack: 0.012,
        filterFreq: 2400,
      });
    });
    this.vibrate(18);
  }

  // Clean ballot cast tone
  playVoteCast(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    [392.0, 523.25].forEach((freq, idx) => {
      this.playTone(ctx, out, {
        freq,
        type: 'sine',
        startTime: now + idx * 0.05,
        duration: 0.16,
        gain: 0.085,
        attack: 0.005,
        filterFreq: 2200,
      });
    });
    this.vibrate(12);
  }

  // Warm celebratory brass/bell victory fanfare
  playVictory(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const melody = [
      { freq: 523.25, t: 0, dur: 0.22 },
      { freq: 659.25, t: 0.085, dur: 0.22 },
      { freq: 783.99, t: 0.17, dur: 0.24 },
      { freq: 1046.5, t: 0.26, dur: 0.48 },
    ];
    melody.forEach((note) => {
      this.playTone(ctx, out, {
        freq: note.freq,
        type: 'triangle',
        startTime: now + note.t,
        duration: note.dur,
        gain: 0.11,
        attack: 0.01,
        filterFreq: 3000,
      });
      this.playTone(ctx, out, {
        freq: note.freq * 0.5,
        type: 'sine',
        startTime: now + note.t,
        duration: note.dur,
        gain: 0.055,
        attack: 0.012,
        filterFreq: 1800,
      });
    });
    this.vibrate([25, 35, 50]);
  }

  // Playful warm descending wah-wah defeat motif
  playDefeat(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const steps = [
      { f1: 392.0, f2: 370.0, t: 0, dur: 0.18 },
      { f1: 369.99, f2: 349.23, t: 0.18, dur: 0.18 },
      { f1: 349.23, f2: 329.63, t: 0.36, dur: 0.18 },
      { f1: 329.63, f2: 246.94, t: 0.54, dur: 0.42 },
    ];
    steps.forEach((s) => {
      this.playTone(ctx, out, {
        freq: s.f1,
        endFreq: s.f2,
        type: 'triangle',
        startTime: now + s.t,
        duration: s.dur,
        gain: 0.095,
        attack: 0.012,
        filterFreq: 1600,
      });
    });
    this.vibrate([30, 40, 30]);
  }

  // Backward-compatible tension/suspicion sting
  playSuspicion(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    const notes = [293.66, 349.23, 415.3]; // Diminished warm sting
    notes.forEach((freq, i) => {
      this.playTone(ctx, out, {
        freq,
        type: 'sine',
        startTime: now + i * 0.04,
        duration: 0.42,
        gain: 0.075,
        attack: 0.015,
        filterFreq: 1800,
      });
    });
    this.vibrate([20, 30, 20]);
  }

  // Crisp uplifting chime for correct Hangman letter
  playLetterCorrect(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    this.playTone(ctx, out, {
      freq: 587.33,
      endFreq: 783.99,
      type: 'sine',
      startTime: now,
      duration: 0.16,
      gain: 0.1,
      attack: 0.005,
      filterFreq: 2600,
    });
    this.vibrate(14);
  }

  // Dramatic mournful cinematic cadence for Hangman execution
  playHangmanTragedy(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;

    // Low funeral bell toll + descending minor lament chords
    this.playTone(ctx, out, {
      freq: 110,
      endFreq: 82.41,
      type: 'triangle',
      startTime: now,
      duration: 1.4,
      gain: 0.22,
      attack: 0.02,
      filterFreq: 520,
    });

    const lament = [
      { freq: 329.63, t: 0.08, dur: 0.48 }, // E4
      { freq: 293.66, t: 0.46, dur: 0.48 }, // D4
      { freq: 261.63, t: 0.84, dur: 0.52 }, // C4
      { freq: 220.0, t: 1.24, dur: 1.1 },   // A3
    ];
    lament.forEach((n) => {
      this.playTone(ctx, out, {
        freq: n.freq,
        type: 'sine',
        startTime: now + n.t,
        duration: n.dur,
        gain: 0.12,
        attack: 0.04,
        filterFreq: 1100,
      });
      this.playTone(ctx, out, {
        freq: n.freq * 0.5,
        type: 'triangle',
        startTime: now + n.t,
        duration: n.dur,
        gain: 0.07,
        attack: 0.05,
        filterFreq: 680,
      });
    });

    this.playFilteredNoise(ctx, out, {
      startTime: now,
      duration: 0.9,
      gain: 0.08,
      filterType: 'lowpass',
      startFreq: 900,
      endFreq: 180,
      q: 0.9,
    });
    this.vibrate([90, 60, 120, 80, 160]);
  }

  // Urgent double desk bell for "رفعت الأقلام!" (Pens Up)
  playPencilStop(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    [0, 0.13].forEach((offset) => {
      this.playTone(ctx, out, {
        freq: 1174.66,
        type: 'sine',
        startTime: now + offset,
        duration: 0.36,
        gain: 0.14,
        attack: 0.004,
        filterFreq: 3800,
      });
      this.playTone(ctx, out, {
        freq: 587.33,
        type: 'triangle',
        startTime: now + offset,
        duration: 0.3,
        gain: 0.08,
        attack: 0.004,
        filterFreq: 2200,
      });
    });
    this.vibrate([35, 30, 50]);
  }

  // Deep atmospheric chime for Mafia night phase transitions
  playMafiaNight(): void {
    const engine = this.getContext();
    if (!engine) return;
    const { ctx, out } = engine;
    const now = ctx.currentTime;
    [220, 261.63, 311.13].forEach((freq, i) => {
      this.playTone(ctx, out, {
        freq,
        type: 'sine',
        startTime: now + i * 0.11,
        duration: 0.65,
        gain: 0.09,
        attack: 0.025,
        filterFreq: 1300,
      });
    });
    this.vibrate(25);
  }
}

export const soundFx = new SoundEngine();
