const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const smooth = value => {
  const x = clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

export class Rhythm {
  target = .128;
  phase = -.20;
  time = 0;
  window = .049;
  energy = 100;
  hits = 0;
  lastLap = -Infinity;
  lastClick = -Infinity;

  tick(dt) {
    this.time += dt;
    this.phase += dt * (.81 + .020 * this.time + .00031 * this.time ** 2);
    this.window = .049 - .038 * smooth(this.time / 90);
    this.energy = Math.max(0, this.energy - dt * (4.25 + .020 * this.time + 22.5 * smooth((this.time - 78) / 13)));
  }

  click() {
    if (this.time - this.lastClick < .109) return null;
    this.lastClick = this.time;
    const distance = this.phase - this.target;
    const lap = Math.round(distance);
    if (Math.abs(distance - lap) <= this.window) {
      if (lap === this.lastLap) return null;
      this.lastLap = lap;
      this.hits++;
      const gain = 7.7 - 6.42 * smooth((this.time - 47) / 37);
      this.energy = Math.min(100, this.energy + gain);
      return true;
    }
    this.energy = Math.max(0, this.energy - 8.5);
    return false;
  }
}
