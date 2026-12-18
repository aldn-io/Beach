export type GL = WebGL2RenderingContext;

type UniformValue = number | readonly number[] | Float32Array;
type BindingValue = UniformValue | WebGLTexture;

interface Uniform {
  location: WebGLUniformLocation;
  type: number;
}

export interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
}

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const FULLSCREEN_VERTEX = `void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

export interface DrawOptions {
  mode: 'fullscreen' | 'points';
  count?: number;
  additive?: boolean;
}

const FULLSCREEN: DrawOptions = { mode: 'fullscreen' };

export function createContext(canvas: HTMLCanvasElement): GL {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false });
  if (!gl) throw new Error('WebGL2 is not available.');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are not supported.');
  gl.bindVertexArray(gl.createVertexArray());
  return gl;
}

function compile(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader compilation failed.');
  }
  return shader;
}

export class Program {
  private readonly handle: WebGLProgram;
  private readonly uniforms = new Map<string, Uniform>();

  constructor(private readonly gl: GL, fragmentChunks: string[], vertexChunks: string[] = [FULLSCREEN_VERTEX]) {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, HEADER + vertexChunks.join('\n')));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, HEADER + fragmentChunks.join('\n')));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Program link failed.');
    }
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let index = 0; index < count; index++) {
      const info = gl.getActiveUniform(program, index);
      const location = info && gl.getUniformLocation(program, info.name);
      if (info && location) this.uniforms.set(info.name.replace(/\[0\]$/, ''), { location, type: info.type });
    }
    this.handle = program;
  }

  run(target: Target | null, bindings: Record<string, BindingValue>, draw: DrawOptions = FULLSCREEN): void {
    const gl = this.gl;
    gl.useProgram(this.handle);
    let unit = 0;
    for (const [name, value] of Object.entries(bindings)) {
      const uniform = this.uniforms.get(name);
      if (!uniform) continue;
      if (value instanceof WebGLTexture) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value);
        gl.uniform1i(uniform.location, unit++);
      } else {
        this.assign(uniform, typeof value === 'number' ? [value] : value);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
    gl.viewport(0, 0, target ? target.width : gl.drawingBufferWidth, target ? target.height : gl.drawingBufferHeight);
    if (draw.additive) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
    }
    if (draw.mode === 'points') gl.drawArrays(gl.POINTS, 0, draw.count ?? 0);
    else gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (draw.additive) gl.disable(gl.BLEND);
  }

  private assign({ location, type }: Uniform, value: readonly number[] | Float32Array): void {
    const gl = this.gl;
    const data = value instanceof Float32Array ? value : Float32Array.from(value);
    switch (type) {
      case gl.FLOAT: gl.uniform1fv(location, data); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(location, data); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(location, data); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(location, data); break;
      case gl.INT:
      case gl.BOOL: gl.uniform1iv(location, Int32Array.from(data)); break;
      default: throw new Error(`Unsupported uniform type ${type}.`);
    }
  }
}

export function createTarget(gl: GL, width: number, height: number, precision: 'full' | 'half' = 'full'): Target {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (precision === 'half') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('Float framebuffer is incomplete.');
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, framebuffer, width, height };
}

export function clearTarget(gl: GL, target: Target): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

export function uploadTarget(gl: GL, target: Target, data: Float32Array): void {
  gl.bindTexture(gl.TEXTURE_2D, target.texture);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, target.width, target.height, gl.RGBA, gl.FLOAT, data);
}

export class DoubleTarget {
  read: Target;
  write: Target;

  constructor(private readonly gl: GL, width: number, height: number) {
    this.read = createTarget(gl, width, height);
    this.write = createTarget(gl, width, height);
  }

  upload(data: Float32Array): void {
    uploadTarget(this.gl, this.read, data);
    uploadTarget(this.gl, this.write, data);
  }

  swap(): void {
    [this.read, this.write] = [this.write, this.read];
  }
}
