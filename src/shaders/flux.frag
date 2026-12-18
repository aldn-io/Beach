uniform float uDt;
uniform float uCell;
uniform float uViscosity;

out vec4 outFlux;

const float GRAVITY = 9.81;

float pipe(float previous, float bed, float surface, ivec2 neighbor) {
  if (!inside(neighbor)) return 0.0;
  float neighborBed = texelFetch(uGround, neighbor, 0).r;
  float neighborSurface = neighborBed + texelFetch(uWater, neighbor, 0).r;
  float interfaceDepth = max(0.0, max(surface, neighborSurface) - max(bed, neighborBed));
  float friction = uViscosity * (0.15 + 0.02 / max(interfaceDepth, 0.004));
  return max(0.0, previous * exp(-uDt * friction) + uDt * GRAVITY * interfaceDepth * (surface - neighborSurface));
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float bed = texelFetch(uGround, p, 0).r;
  float depth = texelFetch(uWater, p, 0).r;
  float surface = bed + depth;
  vec4 previous = texelFetch(uFlux, p, 0);

  vec4 flux = vec4(
    pipe(previous.x, bed, surface, p + ivec2(-1, 0)),
    pipe(previous.y, bed, surface, p + ivec2(1, 0)),
    pipe(previous.z, bed, surface, p + ivec2(0, -1)),
    pipe(previous.w, bed, surface, p + ivec2(0, 1))
  );

  float drained = (flux.x + flux.y + flux.z + flux.w) * uDt;
  float volume = depth * uCell * uCell;
  if (drained > volume) flux *= volume / drained;
  outFlux = flux;
}
