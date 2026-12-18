import { Brush } from './brush';
import { MAX_STEPS_PER_FRAME, SIM_STEP } from './config';
import { Foam } from './foam';
import { createContext } from './gl';
import { Interface } from './interface';
import { Profiler } from './profiler';
import { Ambience } from './audio/ambience';
import { Renderer } from './renderer';
import { defaultSettings } from './settings';
import { Simulation } from './simulation';
import { generateBeach } from './terrain';
import { View } from './view';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const stats = document.querySelector<HTMLDivElement>('#stats')!;

function randomSeed(): number {
  return Math.floor(Math.random() * 0x10000);
}

function readSeed(): number {
  const parsed = parseInt(new URLSearchParams(location.search).get('seed') ?? '', 16);
  return Number.isFinite(parsed) ? parsed >>> 0 : randomSeed();
}

function formatSeed(seed: number): string {
  return seed.toString(16).toUpperCase().padStart(4, '0');
}

function start(): void {
  const settings = defaultSettings();
  const gl = createContext(canvas);
  const view = new View(canvas);
  const renderer = new Renderer(gl);
  const brush = new Brush(canvas, view, () => settings.brushRadius);
  const profiler = new Profiler(gl);
  const ambience = new Ambience();
  ambience.setVolume(settings.sound);
  const wake = () => ambience.start();
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  const castleOptions = () => ({ count: settings.castles, size: settings.castleSize, ruin: settings.castleRuin });
  let seed = readSeed();
  const simulation = new Simulation(gl, generateBeach(seed, castleOptions()));
  const foam = new Foam(gl);

  const load = (next: number) => {
    seed = next;
    simulation.load(generateBeach(seed, castleOptions()));
    foam.reset();
    ui.showSeed(formatSeed(seed));
    history.replaceState(null, '', `?seed=${formatSeed(seed)}`);
  };
  const ui = new Interface(settings, { loadSeed: load, randomBeach: () => load(randomSeed()), rebuild: () => load(seed), setVolume: (volume) => ambience.setVolume(volume) });
  ui.showSeed(formatSeed(seed));
  history.replaceState(null, '', `?seed=${formatSeed(seed)}`);

  let last = performance.now();
  let accumulator = 0;
  let statsAge = 0;
  let loaded = false;

  const frame = (now: number) => {
    const delta = (now - last) / 1000;
    const elapsed = Math.min(delta, 0.1);
    last = now;
    view.resize();
    profiler.enabled = settings.stats;

    accumulator += elapsed;
    profiler.measure('water', () => {
      let steps = 0;
      while (accumulator >= SIM_STEP && steps < MAX_STEPS_PER_FRAME) {
        simulation.step(SIM_STEP, settings);
        accumulator -= SIM_STEP;
        steps++;
      }
      if (steps === MAX_STEPS_PER_FRAME) accumulator = 0;
    });

    const stamps = brush.collect(elapsed);
    if (stamps.length > 0) profiler.measure('brush', () => simulation.stamp(stamps));
    profiler.measure('sand', () => simulation.settle(elapsed));
    profiler.measure('foam', () => foam.update(simulation, elapsed, settings.foam));
    profiler.measure('shade', () => renderer.shade(simulation));
    profiler.measure('render', () => renderer.draw(simulation, foam, view, brush.cursor, settings.debug));

    ambience.update(simulation.time, simulation.beach.waves, settings.waves);
    if (!loaded && simulation.time > 0.5) {
      loaded = true;
      document.querySelector('#loading')?.classList.add('done');
    }
    profiler.endFrame(delta);
    statsAge += delta;
    stats.hidden = !settings.stats;
    if (settings.stats && statsAge > 0.25) {
      stats.textContent = `${profiler.report()} · ${canvas.width}×${canvas.height}`;
      statsAge = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

try {
  start();
} catch (error) {
  const message = document.querySelector<HTMLDivElement>('#error')!;
  message.textContent = error instanceof Error ? error.message : String(error);
  message.hidden = false;
  document.querySelector('#loading')?.classList.add('done');
}
