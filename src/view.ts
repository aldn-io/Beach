import { WORLD_HEIGHT, WORLD_WIDTH } from './config';

export class View {
  scale = 1;
  offsetX = 0;
  offsetY = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  resize(): void {
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    const width = Math.round(this.canvas.clientWidth * ratio);
    const height = Math.round(this.canvas.clientHeight * ratio);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.scale = Math.max(width / WORLD_WIDTH, height / WORLD_HEIGHT);
    this.offsetX = (width - WORLD_WIDTH * this.scale) / 2;
    this.offsetY = (height - WORLD_HEIGHT * this.scale) / 2;
  }

  toWorld(clientX: number, clientY: number): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / rect.width;
    const x = (clientX - rect.left) * ratio;
    const y = (clientY - rect.top) * ratio;
    return [(x - this.offsetX) / this.scale, (y - this.offsetY) / this.scale];
  }
}
