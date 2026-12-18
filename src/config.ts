export const GRID = { width: 512, height: 320, cell: 0.05 } as const;
export const WORLD_WIDTH = GRID.width * GRID.cell;
export const WORLD_HEIGHT = GRID.height * GRID.cell;

export const GRAVITY = 9.81;
export const SIM_STEP = 1 / 240;
export const MAX_STEPS_PER_FRAME = 8;
export const SEA_ROWS = 24;

export const TIDE = { amplitude: 0.1, period: 300 } as const;

export const FOAM = {
  particleColumns: 512,
  particleRows: 512,
  densityWidth: 1024,
  densityHeight: 640,
  pointSize: 4,
} as const;

export const BRUSH = { radius: 0.3, depth: 0.03, holdRate: 4, maxStamps: 32 } as const;
