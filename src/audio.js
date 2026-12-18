const files = { bus: 'bus.mp3', train: 'train.mp3', bike: 'bike.mp3' };

export class Sound {
  constructor() {
    this.levels = { master: 78, music: 24, effects: 67, engine: 48 };
    this.track = new Audio();
    this.track.preload = 'auto';
    this.track.addEventListener('ended', () => {
      if (!this.playing) return;
      this.track.currentTime = this.offset;
      this.track.play().catch(() => {});
    });
  }

  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.effects = this.ctx.createGain();
      this.motorBus = this.ctx.createGain();
      this.effects.connect(this.master);
      this.motorBus.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.motor = this.ctx.createOscillator();
      this.motor.type = 'triangle';
      this.motor.frequency.value = 42;
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0;
      this.motor.connect(this.motorGain).connect(this.motorBus);
      this.motor.start();
      this.police = this.ctx.createOscillator();
      this.police.type = 'sine';
      this.police.frequency.value = 650;
      this.policeGain = this.ctx.createGain();
      this.policeGain.gain.value = 0;
      this.police.connect(this.policeGain).connect(this.effects);
      this.police.start();
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < data.length; i++) {
        brown = (brown + Math.random() * .04 - .02) / 1.023;
        data[i] = brown * 4.1 + (Math.random() - .5) * .22;
      }
      this.noiseBuffer = buffer;
      this.wind = this.ctx.createBufferSource();
      this.wind.buffer = buffer;
      this.wind.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.frequency.value = 540;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.wind.connect(this.windFilter).connect(this.windGain).connect(this.motorBus);
      this.wind.start();
      this.set(this.levels);
    }
    this.ctx.resume().catch(() => {});
  }

  set(levels) {
    this.levels = levels;
    this.track.volume = levels.master * levels.music / 10000;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(levels.master / 100, this.ctx.currentTime, .02);
    this.effects.gain.setTargetAtTime(levels.effects / 100, this.ctx.currentTime, .02);
    this.motorBus.gain.setTargetAtTime(levels.engine / 100, this.ctx.currentTime, .02);
  }

  prepare(mode) {
    this.stopTrack();
    this.offset = mode === 'train' ? 80 : 0;
    this.track.src = new URL(`./audio/${files[mode]}`, document.baseURI).href;
    this.track.load();
  }

  board() {
    const seek = () => {
      if (this.playing) this.track.currentTime = this.offset;
    };
    this.playing = true;
    if (this.track.readyState >= 1) seek();
    else this.track.addEventListener('loadedmetadata', seek, { once: true });
    this.track.play().catch(() => {});
  }

  stopTrack() {
    this.playing = false;
    this.track.pause();
  }

  silence() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const control of [this.motorGain, this.windGain, this.policeGain]) control.gain.setTargetAtTime(0, now, .045);
  }

  pause() {
    this.track.pause();
    this.silence();
    this.ctx?.suspend().catch(() => {});
  }

  resume() {
    this.ctx?.resume().catch(() => {});
    if (this.playing) this.track.play().catch(() => {});
  }

  update(mode, stage, t, speed) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (stage === this.updatedStage && now - this.updatedAt < .033) return;
    this.updatedStage = stage;
    this.updatedAt = now;
    const van = stage === 'cut' && mode === 'bus' && t >= 3.75 && t < 8.5;
    const active = stage === 'ride' || van || (stage === 'intro' && mode !== 'bike');
    const base = mode === 'bike' ? 60 : mode === 'train' ? 40 : 35;
    const motorFreq = base + speed * (mode === 'bike' ? 3.8 : 1.52) + Math.sin(t * (mode === 'train' ? 17 : 9)) * 3.15;
    this.motor.frequency.setTargetAtTime(motorFreq, now, .04);
    this.motorGain.gain.setTargetAtTime(active ? (stage === 'intro' ? .062 : mode === 'bike' ? .084 : .083) : 0, now, .09);
    const wind = .03 + speed / (mode === 'bike' ? 210 : 165);
    this.windGain.gain.setTargetAtTime(active ? wind : stage === 'cut' && mode === 'train' ? .15 : 0, now, .09);
    this.windFilter.frequency.setTargetAtTime(440 + speed * 33, now, .045);
    const siren = mode === 'bike' && (stage === 'intro' || stage === 'ride' && t < 5.2 || stage === 'cut') || mode === 'bus' && stage === 'cut' && t < 3.75;
    this.police.frequency.setTargetAtTime(785 + Math.sin(t * 5.5) * 210, now, .025);
    this.policeGain.gain.setTargetAtTime(siren ? (stage === 'cut' ? .093 : stage === 'ride' ? .026 : .049) : 0, now, .06);
  }

  tone(type, from, to, duration, volume, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    osc.connect(gain).connect(this.effects);
    osc.start(now);
    osc.stop(now + duration);
  }

  noise(from, to, duration, volume) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + .017);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.effects);
    source.start(now, Math.random() * .48);
    source.stop(now + duration);
  }

  hit() { this.tone('sine', 488, 730, .10, .079); }
  miss() { this.tone('triangle', 173, 90, .14, .092); }
  spark(big = false) {
    this.tone('sawtooth', big ? 192 : 270, 61, big ? .25 : .16, big ? .11 : .047);
    this.noise(5100, 560, big ? .30 : .12, big ? .24 : .105);
  }
  drink() {
    this.noise(4700, 308, .48, .13);
    this.tone('sine', 207, 97, .15, .12, .41);
    this.tone('sine', 187, 83, .20, .09, .66);
  }
  impact() {
    this.noise(3700, 87, .50, .40);
    this.tone('triangle', 69, 24, .42, .41);
  }
  heartbeat() {
    this.tone('sine', 61, 43, .22, .39);
    this.tone('sine', 54, 35, .19, .23, .18);
  }
}
