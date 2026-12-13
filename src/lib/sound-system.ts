export type SoundEffectType =
  | 'button'
  | 'route'
  | 'dashboardRoute'
  | 'toggle'
  | 'seat'
  | 'swipe'
  | 'success'
  | 'error';

class AviationSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private lastPlayedByChannel: Record<string, number> = {};

  public setEnabled(next: boolean) {
    this.enabled = next;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    ctx: AudioContext,
    options: {
      freq: number;
      endFreq?: number;
      type?: OscillatorType;
      startOffset?: number;
      duration: number;
      gain: number;
    }
  ) {
    const startTime = ctx.currentTime + (options.startOffset ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(options.freq, startTime);
    if (options.endFreq && options.endFreq !== options.freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, options.endFreq),
        startTime + options.duration
      );
    }

    // Smooth attack & exponential release to avoid clicks/pops
    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(options.gain, startTime + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, startTime + options.duration);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + options.duration + 0.02);
  }

  public play(effect: SoundEffectType, forcePlay = false) {
    if (!this.enabled && !forcePlay) return;
    const now = performance.now();

    // Prevent double triggers across click + route change within short burst
    const channel =
      effect === 'route' || effect === 'dashboardRoute'
        ? 'navigation'
        : effect === 'swipe'
          ? 'gesture'
          : 'ui';
    const cooldown = channel === 'navigation' ? 140 : channel === 'gesture' ? 260 : 40;
    if (now - (this.lastPlayedByChannel[channel] ?? 0) < cooldown) {
      return;
    }
    this.lastPlayedByChannel[channel] = now;

    const ctx = this.getContext();
    if (!ctx) return;

    switch (effect) {
      case 'button': {
        // Tactile soft glass micro-click
        this.playTone(ctx, {
          freq: 700,
          endFreq: 310,
          type: 'sine',
          duration: 0.042,
          gain: 0.055,
        });
        break;
      }

      case 'toggle': {
        // Precision two-step glass switch cue
        this.playTone(ctx, {
          freq: 460,
          endFreq: 690,
          type: 'triangle',
          duration: 0.055,
          gain: 0.05,
        });
        this.playTone(ctx, {
          freq: 920,
          type: 'sine',
          startOffset: 0.022,
          duration: 0.045,
          gain: 0.035,
        });
        break;
      }

      case 'route': {
        // Airy public cabin-chime ascending fifth (D5 -> A5)
        this.playTone(ctx, {
          freq: 587.33,
          type: 'sine',
          duration: 0.14,
          gain: 0.05,
        });
        this.playTone(ctx, {
          freq: 880.0,
          type: 'sine',
          startOffset: 0.055,
          duration: 0.19,
          gain: 0.055,
        });
        break;
      }

      case 'dashboardRoute': {
        // Crisp cockpit workspace route glide (F5 -> C6)
        this.playTone(ctx, {
          freq: 698.46,
          type: 'sine',
          duration: 0.11,
          gain: 0.048,
        });
        this.playTone(ctx, {
          freq: 1046.5,
          type: 'sine',
          startOffset: 0.045,
          duration: 0.17,
          gain: 0.052,
        });
        break;
      }

      case 'seat': {
        // Precision crystal lock harmonic for cabin seat selection
        this.playTone(ctx, {
          freq: 880.0,
          type: 'sine',
          duration: 0.11,
          gain: 0.055,
        });
        this.playTone(ctx, {
          freq: 1318.51,
          type: 'sine',
          startOffset: 0.03,
          duration: 0.15,
          gain: 0.045,
        });
        break;
      }

      case 'swipe': {
        this.playTone(ctx, {
          freq: 260,
          endFreq: 620,
          type: 'sine',
          duration: 0.16,
          gain: 0.032,
        });
        this.playTone(ctx, {
          freq: 520,
          endFreq: 780,
          type: 'triangle',
          startOffset: 0.035,
          duration: 0.12,
          gain: 0.018,
        });
        break;
      }

      case 'success': {
        // Warm aviation boarding major triad (C5 -> E5 -> G5)
        this.playTone(ctx, { freq: 523.25, type: 'sine', duration: 0.14, gain: 0.055 });
        this.playTone(ctx, {
          freq: 659.25,
          type: 'sine',
          startOffset: 0.065,
          duration: 0.15,
          gain: 0.055,
        });
        this.playTone(ctx, {
          freq: 783.99,
          type: 'sine',
          startOffset: 0.13,
          duration: 0.24,
          gain: 0.06,
        });
        break;
      }

      case 'error': {
        // Soft muted descending alert
        this.playTone(ctx, {
          freq: 330,
          endFreq: 260,
          type: 'triangle',
          duration: 0.11,
          gain: 0.05,
        });
        this.playTone(ctx, {
          freq: 240,
          endFreq: 190,
          type: 'triangle',
          startOffset: 0.08,
          duration: 0.15,
          gain: 0.045,
        });
        break;
      }
    }
  }
}

export const soundSystem = new AviationSoundEngine();
