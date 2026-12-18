export type NoiseColor = 'white' | 'pink' | 'brown' | 'fizz';

export function createNoiseBuffer(context: BaseAudioContext, color: NoiseColor, seconds: number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    fill(data, color);
  }
  return buffer;
}

function fill(data: Float32Array, color: NoiseColor): void {
  if (color === 'fizz') {
    fillFizz(data);
    return;
  }
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    switch (color) {
      case 'white':
        data[i] = white;
        break;
      case 'pink':
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
        break;
      case 'brown':
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = brown * 3.5;
        break;
    }
  }
}

function fillFizz(data: Float32Array): void {
  const bubbles = Math.floor(data.length / 120);
  for (let n = 0; n < bubbles; n++) {
    const length = 80 + Math.floor(Math.random() * 400);
    const start = Math.floor(Math.random() * (data.length - length));
    const amplitude = 0.08 + 0.12 * Math.random();
    for (let i = 0; i < length; i++) {
      const window = Math.sin((Math.PI * i) / length);
      data[start + i] += (Math.random() * 2 - 1) * amplitude * window * window;
    }
  }
}

export function createReverbImpulse(context: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}
