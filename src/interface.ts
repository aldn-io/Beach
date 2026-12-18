import type { Settings } from './settings';

const IDLE_DELAY = 2500;

interface Actions {
  loadSeed(seed: number): void;
  randomBeach(): void;
  rebuild(): void;
  setVolume(volume: number): void;
}

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element ${selector}.`);
  return found;
}

export class Interface {
  private readonly starfish = element<HTMLButtonElement>('#starfish');
  private readonly panel = element<HTMLFormElement>('#settings');
  private readonly seedInput = element<HTMLInputElement>('#seed');
  private readonly debugInput = element<HTMLInputElement>('#debug');
  private readonly statsInput = element<HTMLInputElement>('#stats-toggle');
  private idleTimer = 0;

  constructor(private readonly settings: Settings, actions: Actions) {
    this.starfish.addEventListener('click', () => this.toggle());

    this.panel.addEventListener('submit', (event) => {
      event.preventDefault();
      const seed = parseInt(this.seedInput.value, 16);
      if (Number.isFinite(seed)) actions.loadSeed(seed >>> 0);
    });
    element<HTMLButtonElement>('#new-beach').addEventListener('click', () => actions.randomBeach());

    this.bindRange('#waves', (value) => (settings.waves = value), settings.waves);
    this.bindRange('#viscosity', (value) => (settings.viscosity = value), settings.viscosity);
    this.bindRange('#foam', (value) => (settings.foam = value), settings.foam);
    this.bindRange('#sound', (value) => actions.setVolume((settings.sound = value)), settings.sound);
    this.bindRange('#brush', (value) => (settings.brushRadius = value), settings.brushRadius);
    this.bindRange('#castles', (value) => (settings.castles = value), settings.castles, actions.rebuild);
    this.bindRange('#castle-size', (value) => (settings.castleSize = value), settings.castleSize, actions.rebuild);
    this.bindRange('#castle-ruin', (value) => (settings.castleRuin = value), settings.castleRuin, actions.rebuild);
    this.debugInput.checked = settings.debug;
    this.debugInput.addEventListener('change', () => (settings.debug = this.debugInput.checked));
    this.statsInput.checked = settings.stats;
    this.statsInput.addEventListener('change', () => (settings.stats = this.statsInput.checked));

    for (const type of ['pointermove', 'pointerdown', 'keydown'] as const) {
      window.addEventListener(type, () => this.wake());
    }
    window.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'Escape') this.close();
      else if (event.key === 'r' || event.key === 'R') actions.randomBeach();
      else if (event.key === 'd' || event.key === 'D') this.setDebug(!settings.debug);
    });
    this.wake();
  }

  showSeed(label: string): void {
    this.seedInput.value = label;
  }

  private bindRange(selector: string, assign: (value: number) => void, initial: number, commit?: () => void): void {
    const input = element<HTMLInputElement>(selector);
    input.value = String(initial);
    input.addEventListener('input', () => assign(Number(input.value)));
    if (commit) input.addEventListener('change', commit);
  }

  private setDebug(enabled: boolean): void {
    this.settings.debug = enabled;
    this.debugInput.checked = enabled;
  }

  private toggle(): void {
    if (this.panel.hidden) this.open();
    else this.close();
  }

  private open(): void {
    this.panel.hidden = false;
    this.starfish.setAttribute('aria-expanded', 'true');
    this.wake();
  }

  private close(): void {
    this.panel.hidden = true;
    this.starfish.setAttribute('aria-expanded', 'false');
    this.wake();
  }

  private wake(): void {
    this.starfish.classList.remove('idle');
    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => {
      const busy = !this.panel.hidden || this.starfish.matches(':hover, :focus-visible');
      if (!busy) this.starfish.classList.add('idle');
      else this.wake();
    }, IDLE_DELAY);
  }
}
