import { BRUSH } from './config';

export interface Settings {
  waves: number;
  viscosity: number;
  foam: number;
  brushRadius: number;
  debug: boolean;
  sound: number;
  stats: boolean;
  castles: number;
  castleSize: number;
  castleRuin: number;
}

export function defaultSettings(): Settings {
  return { waves: 1, viscosity: 1, foam: 1, brushRadius: BRUSH.radius, debug: false, sound: 0.7, stats: false, castles: 1, castleSize: 1.4, castleRuin: 0.5 };
}
