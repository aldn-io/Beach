uniform float uDt;
uniform float uCell;
uniform float uTime;
uniform float uTide;
uniform float uSeaRows;
uniform vec4 uWaves[3];
uniform float uWaveScale;

out vec4 outWater;

const float MAX_SPEED = 4.0;
const float INFILTRATION = 0.0006;
const float WET = 0.003;

vec4 fluxAt(ivec2 p) {
  return inside(p) ? texelFetch(uFlux, p, 0) : vec4(0.0);
}

float wetSurface(ivec2 p, float fallback) {
  if (!inside(p)) return fallback;
  float depth = texelFetch(uWater, p, 0).r;
  return depth > WET ? texelFetch(uGround, p, 0).r + depth : fallback;
}

float seaSurface(float x) {
  float swell = 0.0;
  for (int i = 0; i < 3; i++) {
    swell += uWaves[i].x * sin(uWaves[i].y * uTime - uWaves[i].z * x + uWaves[i].w);
  }
  return uTide + uWaveScale * swell;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 water = texelFetch(uWater, p, 0);
  vec4 flux = texelFetch(uFlux, p, 0);
  float bed = texelFetch(uGround, p, 0).r;

  vec4 left = fluxAt(p + ivec2(-1, 0));
  vec4 right = fluxAt(p + ivec2(1, 0));
  vec4 seaward = fluxAt(p + ivec2(0, -1));
  vec4 landward = fluxAt(p + ivec2(0, 1));

  float inflow = left.y + right.x + seaward.w + landward.z;
  float outflow = flux.x + flux.y + flux.z + flux.w;
  float depth = max(0.0, water.r + uDt * (inflow - outflow) / (uCell * uCell));
  if (bed > uTide) depth = max(0.0, depth - INFILTRATION * uDt);

  float meanDepth = 0.5 * (water.r + depth);
  vec2 flow = 0.5 * vec2(left.y - flux.x + flux.y - right.x, seaward.w - flux.z + flux.w - landward.z);
  vec2 velocity = meanDepth > WET ? flow / (uCell * meanDepth) : vec2(0.0);
  float speed = length(velocity);
  if (speed > MAX_SPEED) velocity *= MAX_SPEED / speed;

  float surface = bed + depth;
  vec2 slope = vec2(
    wetSurface(p + ivec2(1, 0), surface) - wetSurface(p + ivec2(-1, 0), surface),
    wetSurface(p + ivec2(0, 1), surface) - wetSurface(p + ivec2(0, -1), surface)
  ) / (2.0 * uCell);
  float stillDepth = max(uTide - bed, 0.03);
  float crest = max(surface - uTide, 0.0) / stillDepth;
  float breaking = smoothstep(0.5, 0.9, crest) * smoothstep(0.1, 0.5, velocity.y) + smoothstep(0.2, 0.45, length(slope));
  float swash = smoothstep(0.6, 1.6, speed) * (1.0 - smoothstep(0.04, 0.25, depth));
  float foamSource = (breaking + 0.25 * swash) * step(WET, depth);

  float row = float(p.y) + 0.5;
  if (row < uSeaRows) {
    float weight = 1.0 - row / uSeaRows;
    weight *= weight;
    depth = mix(depth, max(0.0, seaSurface((float(p.x) + 0.5) * uCell) - bed), weight * 0.2);
    foamSource *= 1.0 - weight;
  }

  outWater = vec4(depth, velocity, foamSource);
}
