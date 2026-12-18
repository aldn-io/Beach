import { GRID, SEA_ROWS, TIDE } from './config';
import { DoubleTarget, Program, type GL } from './gl';
import type { Beach } from './terrain';
import grid from './shaders/grid.glsl?raw';
import fluxSource from './shaders/flux.frag?raw';
import waterSource from './shaders/water.frag?raw';
import noise from './shaders/noise.glsl?raw';
import groundSource from './shaders/ground.frag?raw';
import brushSource from './shaders/brush.frag?raw';

const MAX_STAMPS = 32;

export interface Stamp {
  x: number;
  y: number;
  radius: number;
  amount: number;
}

export class Simulation {
  time = 0;
  private frame = 0;

  private readonly fluxProgram: Program;
  private readonly waterProgram: Program;
  private readonly groundProgram: Program;
  private readonly brushProgram: Program;
  private readonly ground: DoubleTarget;
  private readonly water: DoubleTarget;
  private readonly flux: DoubleTarget;
  beach: Beach;

  constructor(gl: GL, beach: Beach) {
    this.fluxProgram = new Program(gl, [grid, fluxSource]);
    this.waterProgram = new Program(gl, [grid, waterSource]);
    this.groundProgram = new Program(gl, [grid, noise, groundSource]);
    this.brushProgram = new Program(gl, [grid, brushSource]);
    this.ground = new DoubleTarget(gl, GRID.width, GRID.height);
    this.water = new DoubleTarget(gl, GRID.width, GRID.height);
    this.flux = new DoubleTarget(gl, GRID.width, GRID.height);
    this.beach = beach;
    this.load(beach);
  }

  get groundTexture(): WebGLTexture {
    return this.ground.read.texture;
  }

  get waterTexture(): WebGLTexture {
    return this.water.read.texture;
  }

  load(beach: Beach): void {
    this.beach = beach;
    this.time = 0;
    this.ground.upload(beach.ground);
    this.water.upload(beach.water);
    this.flux.upload(new Float32Array(beach.water.length));
  }

  tide(): number {
    return TIDE.amplitude * Math.sin((Math.PI * 2 * this.time) / TIDE.period + this.beach.tidePhase);
  }

  step(dt: number, { waves, viscosity }: { waves: number; viscosity: number }): void {
    this.fluxProgram.run(this.flux.write, {
      uGround: this.ground.read.texture,
      uWater: this.water.read.texture,
      uFlux: this.flux.read.texture,
      uDt: dt,
      uCell: GRID.cell,
      uViscosity: viscosity,
    });
    this.flux.swap();

    this.waterProgram.run(this.water.write, {
      uGround: this.ground.read.texture,
      uWater: this.water.read.texture,
      uFlux: this.flux.read.texture,
      uDt: dt,
      uCell: GRID.cell,
      uTime: this.time,
      uTide: this.tide(),
      uSeaRows: SEA_ROWS,
      uWaves: this.beach.waves,
      uWaveScale: waves,
    });
    this.water.swap();

    this.time += dt;
  }

  settle(dt: number): void {
    this.groundProgram.run(this.ground.write, {
      uGround: this.ground.read.texture,
      uWater: this.water.read.texture,
      uDt: dt,
      uCell: GRID.cell,
      uFrame: this.frame++,
    });
    this.ground.swap();
  }

  stamp(stamps: Stamp[]): void {
    for (let start = 0; start < stamps.length; start += MAX_STAMPS) {
      const batch = stamps.slice(start, start + MAX_STAMPS);
      const packed = new Float32Array(MAX_STAMPS * 4);
      batch.forEach(({ x, y, radius, amount }, index) => packed.set([x, y, radius, amount], index * 4));
      this.brushProgram.run(this.ground.write, {
        uGround: this.ground.read.texture,
        uStamps: packed,
        uStampCount: batch.length,
        uCell: GRID.cell,
      });
      this.ground.swap();
    }
  }
}
