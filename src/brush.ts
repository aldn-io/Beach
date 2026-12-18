import { BRUSH } from './config';
import type { Cursor } from './renderer';
import type { Stamp } from './simulation';
import type { View } from './view';

type Point = [number, number];

export class Brush {
  private position: Point | null = null;
  private trail: Point | null = null;
  private pressed = false;
  private build = false;

  constructor(canvas: HTMLCanvasElement, view: View, private readonly radius: () => number) {
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      this.pressed = true;
      this.build = event.shiftKey || event.button === 2;
      this.position = view.toWorld(event.clientX, event.clientY);
      this.trail = this.position;
    });
    canvas.addEventListener('pointermove', (event) => {
      this.position = view.toWorld(event.clientX, event.clientY);
      if (this.pressed) this.build = event.shiftKey || (event.buttons & 2) !== 0;
    });
    const release = () => {
      this.pressed = false;
      this.trail = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => {
      if (!this.pressed) this.position = null;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  get cursor(): Cursor | null {
    return this.position && { x: this.position[0], y: this.position[1], radius: this.radius() };
  }

  collect(dt: number): Stamp[] {
    if (!this.pressed || !this.position || !this.trail) return [];
    const sign = this.build ? -1 : 1;
    const [x, y] = this.position;
    const [startX, startY] = this.trail;
    const distance = Math.hypot(x - startX, y - startY);
    const radius = this.radius();
    const spacing = radius * 0.35;

    if (distance < spacing) {
      return [{ x, y, radius, amount: sign * BRUSH.depth * BRUSH.holdRate * dt }];
    }

    const count = Math.min(Math.floor(distance / spacing), BRUSH.maxStamps);
    const step = spacing / distance;
    const stamps: Stamp[] = [];
    for (let index = 1; index <= count; index++) {
      const t = index * step;
      stamps.push({ x: startX + (x - startX) * t, y: startY + (y - startY) * t, radius, amount: sign * BRUSH.depth });
    }
    const reached = Math.min(count * step, 1);
    this.trail = [startX + (x - startX) * reached, startY + (y - startY) * reached];
    return stamps;
  }
}
