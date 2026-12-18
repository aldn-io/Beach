export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Noise2D {
  private readonly values: Float32Array;
  private readonly permutation: Uint8Array;

  constructor(random: () => number) {
    this.values = Float32Array.from({ length: 256 }, () => random());
    const order = Array.from({ length: 256 }, (_, index) => index);
    for (let index = order.length - 1; index > 0; index--) {
      const swap = Math.floor(random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }
    this.permutation = Uint8Array.from([...order, ...order]);
  }

  sample(x: number, y: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const top = lerp(this.lattice(ix, iy), this.lattice(ix + 1, iy), fx);
    const bottom = lerp(this.lattice(ix, iy + 1), this.lattice(ix + 1, iy + 1), fx);
    return lerp(top, bottom, fy);
  }

  fbm(x: number, y: number, octaves = 5): number {
    let sum = 0;
    let amplitude = 0.5;
    let total = 0;
    for (let octave = 0; octave < octaves; octave++) {
      sum += amplitude * this.sample(x, y);
      total += amplitude;
      x = x * 2.03 + 17.1;
      y = y * 2.03 + 9.7;
      amplitude *= 0.5;
    }
    return sum / total;
  }

  private lattice(x: number, y: number): number {
    return this.values[this.permutation[(x & 255) + this.permutation[y & 255]]];
  }
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
