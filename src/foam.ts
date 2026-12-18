import { FOAM, GRID, WORLD_HEIGHT, WORLD_WIDTH } from './config';
import { clearTarget, createTarget, DoubleTarget, Program, type GL, type Target } from './gl';
import type { Simulation } from './simulation';
import grid from './shaders/grid.glsl?raw';
import noise from './shaders/noise.glsl?raw';
import updateSource from './shaders/foam-update.frag?raw';
import splatVertex from './shaders/foam-splat.vert?raw';
import splatFragment from './shaders/foam-splat.frag?raw';

export const FOAM_CELL = WORLD_WIDTH / FOAM.densityWidth;

export class Foam {
  private readonly particles: DoubleTarget;
  private readonly density: Target;
  private readonly updateProgram: Program;
  private readonly splatProgram: Program;
  private readonly count = FOAM.particleColumns * FOAM.particleRows;
  private frame = 0;

  constructor(private readonly gl: GL) {
    this.particles = new DoubleTarget(gl, FOAM.particleColumns, FOAM.particleRows);
    this.density = createTarget(gl, FOAM.densityWidth, FOAM.densityHeight, 'half');
    this.updateProgram = new Program(gl, [grid, noise, updateSource]);
    this.splatProgram = new Program(gl, [splatFragment], [splatVertex]);
    this.reset();
  }

  get densityTexture(): WebGLTexture {
    return this.density.texture;
  }

  reset(): void {
    this.particles.upload(new Float32Array(this.count * 4));
  }

  update(simulation: Simulation, dt: number, amount: number): void {
    this.updateProgram.run(this.particles.write, {
      uGround: simulation.groundTexture,
      uWater: simulation.waterTexture,
      uParticles: this.particles.read.texture,
      uDt: dt,
      uCell: GRID.cell,
      uFrame: this.frame++,
      uWorld: [WORLD_WIDTH, WORLD_HEIGHT],
      uTime: simulation.time,
      uSpawnScale: amount,
    });
    this.particles.swap();

    clearTarget(this.gl, this.density);
    this.splatProgram.run(
      this.density,
      { uParticles: this.particles.read.texture, uWorld: [WORLD_WIDTH, WORLD_HEIGHT], uPointSize: FOAM.pointSize },
      { mode: 'points', count: this.count, additive: true },
    );
  }
}
