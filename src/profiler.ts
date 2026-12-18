import type { GL } from './gl';

interface TimerExtension {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

interface PendingQuery {
  label: string;
  query: WebGLQuery;
}

const SMOOTHING = 0.9;

export class Profiler {
  enabled = false;

  private readonly extension: TimerExtension | null;
  private readonly pending: PendingQuery[] = [];
  private readonly timings = new Map<string, number>();
  private frameTime = 1 / 60;
  private active = false;

  constructor(private readonly gl: GL) {
    this.extension = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null;
  }

  measure(label: string, work: () => void): void {
    const extension = this.extension;
    if (!this.enabled || !extension || this.active) {
      work();
      return;
    }
    const query = this.gl.createQuery();
    this.gl.beginQuery(extension.TIME_ELAPSED_EXT, query);
    this.active = true;
    try {
      work();
    } finally {
      this.gl.endQuery(extension.TIME_ELAPSED_EXT);
      this.active = false;
      this.pending.push({ label, query });
    }
  }

  endFrame(elapsed: number): void {
    this.frameTime = this.frameTime * SMOOTHING + elapsed * (1 - SMOOTHING);
    this.collect();
  }

  report(): string {
    const fps = `${Math.round(1 / this.frameTime)} fps`;
    if (!this.extension) return `${fps} · GPU timers unavailable`;
    const passes = [...this.timings].map(([label, ms]) => `${label} ${ms.toFixed(2)} ms`);
    return [fps, ...passes].join(' · ');
  }

  private collect(): void {
    const extension = this.extension;
    if (!extension) return;
    const gl = this.gl;
    const disjoint = gl.getParameter(extension.GPU_DISJOINT_EXT) as boolean;
    while (this.pending.length > 0) {
      const { label, query } = this.pending[0];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break;
      this.pending.shift();
      if (!disjoint) {
        const ms = (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6;
        const previous = this.timings.get(label) ?? ms;
        this.timings.set(label, previous * SMOOTHING + ms * (1 - SMOOTHING));
      }
      gl.deleteQuery(query);
    }
  }
}
