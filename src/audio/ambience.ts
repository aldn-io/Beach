import { WORLD_WIDTH } from '../config';
import { createNoiseBuffer, createReverbImpulse } from './noise';

const TRAVEL_DELAY = 2.2;
const BREAK_THRESHOLD = 0.03;

interface Buffers {
  pink: AudioBuffer;
  brown: AudioBuffer;
  fizz: AudioBuffer;
}

export class Ambience {
  private context: BaseAudioContext | null = null;
  private master!: GainNode;
  private reverb!: GainNode;
  private wind!: GainNode;
  private buffers!: Buffers;
  private volume = 0.7;
  private previousSwell = 0;
  private rising = false;
  private nextGull = 0;
  private windPhase = Math.random() * 100;

  start(): void {
    if (this.context instanceof AudioContext) {
      void this.context.resume();
      return;
    }
    this.connect(new AudioContext());
  }

  connect(context: BaseAudioContext): void {
    this.context = context;
    this.buffers = {
      pink: createNoiseBuffer(context, 'pink', 6),
      brown: createNoiseBuffer(context, 'brown', 6),
      fizz: createNoiseBuffer(context, 'fizz', 4),
    };

    this.master = context.createGain();
    this.master.gain.value = this.volume;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    this.master.connect(limiter).connect(context.destination);

    const convolver = context.createConvolver();
    convolver.buffer = createReverbImpulse(context, 3, 3);
    this.reverb = context.createGain();
    this.reverb.gain.value = 0.5;
    this.reverb.connect(convolver).connect(this.master);

    this.loop(this.buffers.brown, 0.14, this.filter('lowpass', 320, 0.7));
    this.wind = this.loop(this.buffers.pink, 0.012, this.filter('bandpass', 500, 0.7));
    this.nextGull = context.currentTime + 3 + Math.random() * 6;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.context) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.1);
  }

  update(time: number, waves: Float32Array, waveScale: number): void {
    const context = this.context;
    if (!context || context.state !== 'running' || this.volume <= 0) return;

    const swell = this.swellAt(time - TRAVEL_DELAY, waves) * waveScale;
    if (this.rising && swell < this.previousSwell && this.previousSwell > BREAK_THRESHOLD * waveScale) {
      this.crash(Math.min(1, this.previousSwell / 0.14));
    }
    this.rising = swell > this.previousSwell;
    this.previousSwell = swell;

    this.windPhase += 0.004;
    const gust = 0.008 + 0.012 * (0.5 + 0.5 * Math.sin(this.windPhase) * Math.sin(this.windPhase * 2.7 + 1.3));
    this.wind.gain.setTargetAtTime(gust, context.currentTime, 0.8);

    if (context.currentTime > this.nextGull) {
      this.gulls(context.currentTime + 0.05);
      this.nextGull = context.currentTime + 7 + Math.random() * 18;
    }
  }

  private swellAt(time: number, waves: Float32Array): number {
    let swell = 0;
    for (let i = 0; i < waves.length; i += 4) {
      swell += waves[i] * Math.sin(waves[i + 1] * time - waves[i + 2] * (WORLD_WIDTH / 2) + waves[i + 3]);
    }
    return swell;
  }

  private crash(intensity: number): void {
    const context = this.context!;
    const now = context.currentTime;
    const pan = this.panner((Math.random() - 0.5) * 0.6);
    pan.connect(this.master);
    pan.connect(this.reverb);

    const body = this.source(this.buffers.pink);
    const tone = this.filter('lowpass', 350, 0.5);
    tone.frequency.setValueAtTime(350, now);
    tone.frequency.linearRampToValueAtTime(550 + 350 * intensity, now + 1.8);
    tone.frequency.exponentialRampToValueAtTime(300, now + 6);
    const bodyGain = this.envelope(now, 0.7 * intensity, 1.8, 4.5);
    body.connect(tone).connect(bodyGain).connect(pan);
    body.start(now, Math.random() * 4);
    body.stop(now + 6.5);

    const wash = this.source(this.buffers.pink);
    const washTone = this.filter('bandpass', 1400, 0.4);
    const washSoften = this.filter('lowpass', 4000, 0.5);
    const washGain = this.envelope(now + 0.8, 0.08 * intensity, 1.2, 2.5);
    wash.connect(washTone).connect(washSoften).connect(washGain).connect(pan);
    wash.start(now + 0.8, Math.random() * 4);
    wash.stop(now + 5);

    const fizz = this.source(this.buffers.fizz);
    const fizzTone = this.filter('bandpass', 3000, 0.5);
    const fizzSoften = this.filter('lowpass', 6000, 0.5);
    const fizzGain = this.envelope(now + 1.5, 0.25 * intensity, 1.2, 3.5);
    fizz.connect(fizzTone).connect(fizzSoften).connect(fizzGain).connect(pan);
    fizz.start(now + 1.5, Math.random() * 2);
    fizz.stop(now + 7);
  }

  private gulls(start: number): void {
    const context = this.context!;
    const pan = this.panner((Math.random() - 0.5) * 1.6);
    const distance = 0.04 + Math.random() * 0.08;
    const dry = context.createGain();
    dry.gain.value = distance;
    const wet = context.createGain();
    wet.gain.value = distance * 2.5;
    pan.connect(dry).connect(this.master);
    pan.connect(wet).connect(this.reverb);

    const base = 1250 + Math.random() * 450;
    const calls = 1 + Math.floor(Math.random() * 4);
    let time = start;
    for (let call = 0; call < calls; call++) {
      const length = 0.3 + Math.random() * 0.15;
      this.cry(time, base * (1 + (Math.random() - 0.5) * 0.08), length, pan);
      time += length + 0.05 + Math.random() * 0.15;
    }
  }

  private cry(start: number, base: number, length: number, output: AudioNode): void {
    const context = this.context!;
    const voice = context.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(base * 0.7, start);
    voice.frequency.linearRampToValueAtTime(base * 1.15, start + length * 0.2);
    voice.frequency.exponentialRampToValueAtTime(base * 0.6, start + length);

    const flutter = context.createOscillator();
    flutter.frequency.value = 24 + Math.random() * 10;
    const flutterDepth = context.createGain();
    flutterDepth.gain.value = base * 0.02;
    flutter.connect(flutterDepth).connect(voice.frequency);

    const formant = this.filter('bandpass', base * 1.9, 2.5);
    const soften = this.filter('lowpass', 5200, 0.7);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(1, start + 0.03);
    gain.gain.setValueAtTime(1, start + length * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);

    voice.connect(formant).connect(soften).connect(gain).connect(output);
    voice.start(start);
    flutter.start(start);
    voice.stop(start + length + 0.05);
    flutter.stop(start + length + 0.05);
  }

  private loop(buffer: AudioBuffer, level: number, filter: BiquadFilterNode): GainNode {
    const source = this.source(buffer);
    source.loop = true;
    const gain = this.context!.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  private source(buffer: AudioBuffer): AudioBufferSourceNode {
    const source = this.context!.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  private filter(type: BiquadFilterType, frequency: number, q: number): BiquadFilterNode {
    const filter = this.context!.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  }

  private envelope(start: number, peak: number, attack: number, release: number): GainNode {
    const gain = this.context!.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + release);
    return gain;
  }

  private panner(value: number): StereoPannerNode {
    const panner = this.context!.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, value));
    return panner;
  }
}
