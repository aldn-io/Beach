import { GRAVITY, GRID, TIDE, WORLD_HEIGHT, WORLD_WIDTH } from './config';
import { createCastle, sampleCastle, type Castle } from './castle';
import { mulberry32, Noise2D } from './noise';

const TAU = Math.PI * 2;

export interface Beach {
  seed: number;
  ground: Float32Array;
  water: Float32Array;
  waves: Float32Array;
  tidePhase: number;
}

interface Pool {
  x: number;
  offset: number;
  radius: number;
  depth: number;
}

const SWELL = [
  { amplitude: 0.07, period: 6.5 },
  { amplitude: 0.04, period: 4.8 },
  { amplitude: 0.025, period: 9 },
];

export interface CastleOptions {
  count: number;
  size: number;
  ruin: number;
}

export function generateBeach(seed: number, castleOptions: CastleOptions): Beach {
  const random = mulberry32(seed);
  const noise = new Noise2D(random);
  const range = (min: number, max: number) => min + (max - min) * random();

  const shoreBase = WORLD_HEIGHT * range(0.36, 0.46);
  const tilt = range(-0.15, 0.15);
  const bendAmplitude = range(0.3, 1.4);
  const bendFrequency = range(0.12, 0.3);
  const bendPhase = range(0, TAU);
  const barOffset = range(2.5, 4.5);
  const barHeight = range(0, 0.18);
  const tidePhase = range(0, TAU);
  const seaLevel = TIDE.amplitude * Math.sin(tidePhase);

  const shoreline = (x: number) =>
    shoreBase +
    tilt * (x - WORLD_WIDTH / 2) +
    bendAmplitude * Math.sin(x * bendFrequency + bendPhase) +
    0.8 * (noise.fbm(x * 0.08, 3.7) - 0.5);

  const pools: Pool[] = Array.from({ length: Math.floor(range(1, 4)) }, () => ({
    x: range(2, WORLD_WIDTH - 2),
    offset: range(1.5, 4.5),
    radius: range(0.6, 1.6),
    depth: range(0.08, 0.2),
  }));
  const poolCenters = pools.map((pool) => ({ ...pool, y: shoreline(pool.x) + pool.offset }));

  const castleRandom = mulberry32(seed ^ 0x5a17c0de);
  const castles: Castle[] = [];
  const slot = WORLD_WIDTH / Math.max(1, castleOptions.count);
  for (let index = 0; index < castleOptions.count; index++) {
    const scale = castleOptions.size * (0.8 + 0.35 * castleRandom());
    const x = (index + 0.5) * slot + (castleRandom() - 0.5) * slot * 0.3;
    const y = Math.min(shoreline(x) + 0.2 * scale + castleRandom() * 0.6, WORLD_HEIGHT - 3 * scale);
    castles.push(createCastle(castleRandom, x, y, scale, castleOptions.ruin));
  }

  const { width, height, cell } = GRID;
  const columns = Float32Array.from({ length: width }, (_, i) => shoreline((i + 0.5) * cell));
  const ground = new Float32Array(width * height * 4);
  const water = new Float32Array(width * height * 4);

  for (let j = 0; j < height; j++) {
    const y = (j + 0.5) * cell;
    for (let i = 0; i < width; i++) {
      const x = (i + 0.5) * cell;
      const s = y - columns[i];
      let bed = s < 0 ? -1.2 * Math.tanh(-s / 9) : 0.9 * Math.tanh(s / 8);
      bed += barHeight * Math.exp(-(((s + barOffset) / 1.1) ** 2)) * (0.6 + 0.8 * noise.fbm(x * 0.15, 9.1));
      bed += 0.06 * (noise.fbm(x * 0.25, y * 0.25) - 0.5) + 0.012 * (noise.fbm(x * 1.5, y * 1.5) - 0.5);
      for (const pool of poolCenters) {
        const dx = x - pool.x;
        const dy = y - pool.y;
        bed -= pool.depth * Math.exp(-(dx * dx + dy * dy) / (pool.radius * pool.radius));
      }
      let cohesion = 0;
      for (const castle of castles) {
        const sample = sampleCastle(castle, noise, x, y);
        if (!sample) continue;
        bed += sample.height;
        cohesion = Math.max(cohesion, sample.cohesion);
      }
      const index = (j * width + i) * 4;
      ground[index] = bed;
      ground[index + 2] = cohesion;
      ground[index + 1] = Math.min(1, Math.max(0, (1.5 - s) / 1.5));
      water[index] = Math.max(0, seaLevel - bed);
    }
  }

  const offshoreDepth = Math.max(0.3, seaLevel + 1.2 * Math.tanh(shoreBase / 9));
  const celerity = Math.sqrt(GRAVITY * offshoreDepth);
  const waves = new Float32Array(SWELL.length * 4);
  SWELL.forEach(({ amplitude, period }, index) => {
    const frequency = TAU / period;
    const angle = range(-0.2, 0.2);
    waves.set([amplitude * range(0.8, 1.25), frequency, (frequency / celerity) * Math.sin(angle), range(0, TAU)], index * 4);
  });

  return { seed, ground, water, waves, tidePhase };
}
