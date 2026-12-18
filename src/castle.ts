import type { Noise2D } from './noise';

const TAU = Math.PI * 2;
const MERLON_SPACING = 0.2;

interface Tower {
  x: number;
  y: number;
  radius: number;
  height: number;
  intact: number;
  merlons: number;
  phase: number;
}

interface Wall {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  width: number;
  height: number;
  intact: number;
  gapStart: number;
  gapEnd: number;
}

export interface Castle {
  x: number;
  y: number;
  reach: number;
  towers: Tower[];
  walls: Wall[];
}

export interface CastleSample {
  height: number;
  cohesion: number;
}

export function createCastle(random: () => number, x: number, y: number, scale: number, ruin: number): Castle {
  const range = (min: number, max: number) => min + (max - min) * random();
  const weathered = () => Math.min(1, Math.max(0.15, 1 - ruin * range(0.65, 1.3)));
  const corners = 3 + Math.floor(random() * 3);
  const radius = range(1.6, 2.3) * scale;
  const rotation = range(0, TAU);

  const tower = (tx: number, ty: number, towerRadius: number, height: number): Tower => {
    const intact = weathered();
    return {
      x: tx,
      y: ty,
      radius: towerRadius,
      height: height * (0.35 + 0.65 * intact),
      intact,
      merlons: Math.max(4, Math.round((TAU * towerRadius * 0.8) / MERLON_SPACING)),
      phase: range(0, TAU),
    };
  };

  const towers: Tower[] = Array.from({ length: corners }, (_, index) => {
    const angle = rotation + (TAU * index) / corners + range(-0.2, 0.2);
    const distance = radius * range(0.85, 1.1);
    return tower(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, range(0.4, 0.6) * scale, range(0.45, 0.7) * scale);
  });
  if (random() < 0.7) towers.push(tower(x, y, range(0.65, 0.9) * scale, range(0.6, 0.85) * scale));

  const walls: Wall[] = Array.from({ length: corners }, (_, index) => {
    const a = towers[index];
    const b = towers[(index + 1) % corners];
    const intact = weathered();
    const gapStart = random() < ruin * 1.2 ? range(0.2, 0.55) : 2;
    return {
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      width: range(0.3, 0.42) * scale,
      height: range(0.22, 0.34) * scale * (0.4 + 0.6 * intact),
      intact,
      gapStart,
      gapEnd: gapStart + range(0.15, 0.3),
    };
  });

  return { x, y, reach: radius * 1.15 + 1.4 * scale, towers, walls };
}

export function sampleCastle(castle: Castle, noise: Noise2D, x: number, y: number): CastleSample | null {
  if (Math.hypot(x - castle.x, y - castle.y) > castle.reach) return null;

  const lumps = noise.fbm(x * 5.5, y * 5.5) - 0.5;
  let structure = 0;
  let rubble = 0;

  for (const tower of castle.towers) {
    const decay = 1 - tower.intact;
    const distance = Math.hypot(x - tower.x, y - tower.y) + lumps * (0.05 + 0.16 * decay);
    const top = tower.radius * (0.7 + 0.12 * tower.intact);
    let height = tower.height * (1 - smoothstep(top, tower.radius, distance));
    if (tower.intact > 0.5) {
      const angle = Math.atan2(y - tower.y, x - tower.x);
      const merlon = smoothstep(-0.25, 0.25, Math.sin(angle * tower.merlons + tower.phase));
      const rim = smoothstep(top * 0.62, top * 0.7, distance) * (1 - smoothstep(top * 0.95, top, distance));
      const floor = 1 - smoothstep(top * 0.55, top * 0.65, distance);
      height += 0.07 * tower.intact * (merlon * rim - 0.4 * floor);
    }
    structure = Math.max(structure, height);
    const spread = 0.15 + 0.35 * decay;
    const fall = Math.max(0, 1 - (distance - tower.radius) / spread);
    rubble = Math.max(rubble, tower.height * 0.45 * decay * Math.min(1, fall) * (0.5 + noise.fbm(x * 8, y * 8)));
  }

  for (const wall of castle.walls) {
    const dx = wall.bx - wall.ax;
    const dy = wall.by - wall.ay;
    const length = Math.hypot(dx, dy);
    const t = Math.max(0, Math.min(1, ((x - wall.ax) * dx + (y - wall.ay) * dy) / (length * length)));
    const distance = Math.hypot(x - (wall.ax + dx * t), y - (wall.ay + dy * t)) + lumps * (0.04 + 0.1 * (1 - wall.intact));
    const half = wall.width / 2;
    const profile = 1 - smoothstep(half * 0.55, half, distance);
    if (profile <= 0) continue;
    const toGap = Math.min(Math.abs(t - wall.gapStart), Math.abs(t - wall.gapEnd)) * length;
    const inGap = t > wall.gapStart && t < wall.gapEnd;
    const breach = inGap ? 0.15 * (1 - smoothstep(0, 0.3, toGap)) : smoothstep(0, 0.3, toGap) * 0.85 + 0.15;
    let height = wall.height * profile * breach;
    if (!inGap && wall.intact > 0.5) {
      const merlon = smoothstep(-0.25, 0.25, Math.sin((t * length * Math.PI) / MERLON_SPACING));
      height += 0.05 * wall.intact * merlon * (1 - smoothstep(half * 0.3, half * 0.5, distance)) * breach;
    }
    structure = Math.max(structure, height);
  }

  structure *= 0.96 + 0.08 * lumps;
  return { height: Math.max(structure, rubble), cohesion: smoothstep(0.02, 0.06, structure) };
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
