import { GRID, WORLD_WIDTH } from './config';
import { createTarget, Program, type GL, type Target } from './gl';
import { FOAM_CELL, type Foam } from './foam';
import type { Simulation } from './simulation';
import type { View } from './view';
import grid from './shaders/grid.glsl?raw';
import noise from './shaders/noise.glsl?raw';
import lighting from './shaders/lighting.glsl?raw';
import shadeSource from './shaders/shade.frag?raw';
import detailSource from './shaders/detail.frag?raw';
import renderSource from './shaders/render.frag?raw';

const DETAIL_WIDTH = 1024;
const DETAIL_HEIGHT = 640;
const DETAIL_CELL = WORLD_WIDTH / DETAIL_WIDTH;

export interface Cursor {
  x: number;
  y: number;
  radius: number;
}

export class Renderer {
  private readonly program: Program;
  private readonly shadeProgram: Program;
  private readonly shadeTarget: Target;
  private readonly detailTarget: Target;

  constructor(private readonly gl: GL) {
    this.program = new Program(gl, [grid, noise, lighting, renderSource]);
    this.shadeProgram = new Program(gl, [grid, lighting, shadeSource]);
    this.shadeTarget = createTarget(gl, GRID.width, GRID.height, 'half');
    this.detailTarget = createTarget(gl, DETAIL_WIDTH, DETAIL_HEIGHT, 'half');
    new Program(gl, [noise, detailSource]).run(this.detailTarget, { uDetailCell: DETAIL_CELL });
  }

  shade(simulation: Simulation): void {
    this.shadeProgram.run(this.shadeTarget, { uGround: simulation.groundTexture, uCell: GRID.cell });
  }

  draw(simulation: Simulation, foam: Foam, view: View, cursor: Cursor | null, debug: boolean): void {
    this.program.run(null, {
      uGround: simulation.groundTexture,
      uWater: simulation.waterTexture,
      uFoam: foam.densityTexture,
      uShade: this.shadeTarget.texture,
      uDetail: this.detailTarget.texture,
      uFoamCell: FOAM_CELL,
      uDetailCell: DETAIL_CELL,
      uResolution: [this.gl.drawingBufferWidth, this.gl.drawingBufferHeight],
      uOffset: [view.offsetX, view.offsetY],
      uScale: view.scale,
      uCell: GRID.cell,
      uTime: simulation.time,
      uCursor: cursor ? [cursor.x, cursor.y, cursor.radius] : [0, 0, 0],
      uDebug: debug ? 1 : 0,
    });
  }
}
