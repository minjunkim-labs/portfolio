// Waves on the board: a surface of springs, one per disc. A touch pushes it down, and rings run out from there and come back from the edge.
/** Steps of the surface in a second, and how much of the pull between neighbours acts in one step. Below 0.5 it stays calm. */
const STEPS = 120;
const PULL = 0.17;
/** How much of its speed a disc keeps after a second. */
const KEEPS = 0.12;

export class Waves {
  height = new Float32Array(0);
  private speed = new Float32Array(0);
  private cols = 0;
  private rows = 0;
  private rest = 0;
  /** Nothing moves that anyone could see. */
  still = true;

  size(cols: number, rows: number) {
    if (cols === this.cols && rows === this.rows) return;
    [this.cols, this.rows] = [cols, rows];
    this.height = new Float32Array(cols * rows);
    this.speed = new Float32Array(cols * rows);
    this.still = true;
  }
  /** Pushes the surface down around a place, in discs. */
  push(x: number, y: number, force: number, radius: number) {
    const reach = Math.ceil(radius * 2);
    let felt = 0;
    for (let r = Math.max(0, Math.floor(y) - reach); r <= Math.min(this.rows - 1, y + reach); r += 1) {
      for (let c = Math.max(0, Math.floor(x) - reach); c <= Math.min(this.cols - 1, x + reach); c += 1) {
        const share = force * Math.exp(-((c + 0.5 - x) ** 2 + (r + 0.5 - y) ** 2) / radius ** 2);
        this.speed[r * this.cols + c]! -= share;
        felt = Math.max(felt, share);
      }
    }
    // A hand beside the board, or one that rests, wakes nothing.
    if (felt > 0.001) this.still = false;
  }
  step(seconds: number) {
    if (this.still) return;
    const { cols, rows, height, speed } = this;
    const keep = KEEPS ** (1 / STEPS);
    let most = Infinity;
    for (this.rest += seconds; this.rest >= 1 / STEPS; this.rest -= 1 / STEPS) {
      for (let r = 0, i = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1, i += 1) {
        const here = height[i]!;
        const around = (c ? height[i - 1]! : here) + (c < cols - 1 ? height[i + 1]! : here) + (r ? height[i - cols]! : here) + (r < rows - 1 ? height[i + cols]! : here);
        speed[i] = (speed[i]! + (around - 4 * here) * PULL - here * 0.0009) * keep;
      }
      most = 0;
      for (let i = 0; i < height.length; i += 1) {
        height[i]! += speed[i]!;
        most = Math.max(most, Math.abs(height[i]!) + Math.abs(speed[i]!) * 4);
      }
    }
    if (most < 0.03) {
      height.fill(0);
      speed.fill(0);
      this.still = true;
    }
  }
}
