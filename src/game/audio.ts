class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private radioTimer: number | null = null;
  private radioStep = 0;
  private currentStationId = 'off';

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(mute: boolean) {
    this.muted = mute;
    if (mute) {
      this.stopRadio();
    } else if (this.currentStationId !== 'off') {
      this.startRadio(this.currentStationId);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const pitch = 680 + (Math.random() - 0.5) * 60;
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  playGunshot(weaponId = 'pistol') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dur = weaponId === 'shotgun' ? 0.28 : weaponId === 'assault' ? 0.16 : 0.13;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (dur * 0.35)));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoff = (weaponId === 'shotgun' ? 900 : 1600) * (0.92 + Math.random() * 0.16);
    filter.frequency.setValueAtTime(cutoff, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(weaponId === 'shotgun' ? 0.34 : 0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  playHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  }

  playEngineToggle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(155, ctx.currentTime + 0.18);
    osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.005, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  }

  playCash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [880, 1108.73, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = ctx.currentTime + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playSirenBlip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(920, ctx.currentTime + 0.22);
    osc.frequency.linearRampToValueAtTime(640, ctx.currentTime + 0.44);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.44);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  }

  startRadio(stationId: string) {
    this.currentStationId = stationId;
    this.stopRadioTimer();
    if (this.muted || stationId === 'off') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const stepMs = stationId === 'vice-fm' ? 250 : stationId === 'latin-heat' ? 300 : 225;
    this.radioStep = 0;

    const tick = () => {
      const c = this.ensureContext();
      if (!c || this.muted || this.currentStationId === 'off') return;

      const s = this.radioStep % 8;
      this.radioStep++;

      // Bass / Lead procedural groove tailored by station
      const osc = c.createOscillator();
      const gain = c.createGain();
      if (stationId === 'vice-fm') {
        const arp = [130.81, 164.81, 196.0, 246.94, 196.0, 164.81, 146.83, 196.0];
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(arp[s], c.currentTime);
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(680, c.currentTime);
        gain.gain.setValueAtTime(0.035, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.22);
        osc.connect(filter);
        filter.connect(gain);
      } else if (stationId === 'latin-heat') {
        const dembow = [98.0, 0, 146.83, 98.0, 110.0, 0, 146.83, 123.47];
        if (dembow[s] === 0) return;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(dembow[s], c.currentTime);
        gain.gain.setValueAtTime(0.055, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.2);
        osc.connect(gain);
      } else {
        const trap = [65.41, 65.41, 0, 98.0, 65.41, 0, 82.41, 73.42];
        if (trap[s] === 0) return;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(trap[s], c.currentTime);
        gain.gain.setValueAtTime(0.07, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.19);
        osc.connect(gain);
      }
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.23);
    };

    this.radioTimer = window.setInterval(tick, stepMs);
  }

  private stopRadioTimer() {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
  }

  stopRadio() {
    this.stopRadioTimer();
  }
}

export const sound = new SoundEngine();
