uniform sampler2D uParticles;
uniform float uDt;
uniform float uCell;
uniform int uFrame;
uniform vec2 uWorld;
uniform float uTime;
uniform float uSpawnScale;

out vec4 outParticle;

const float SPAWN_CHANCE = 0.14;
const float DIFFUSION = 0.012;
const float WET = 0.003;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 dice = random3(uvec3(p, uint(uFrame)));
  vec3 more = random3(uvec3(p, uint(uFrame) + 0x9e3779b9u));
  vec4 particle = texelFetch(uParticles, p, 0);

  if (particle.z < particle.w) {
    vec4 water = bilinear(uWater, particle.xy / uCell);
    vec2 wander = (dice.xy - 0.5) * 2.0 * DIFFUSION;
    particle.xy += water.gb * uDt + wander * sqrt(uDt);
    particle.z += uDt * (water.r > WET ? 1.0 : 5.0);
    if (any(lessThan(particle.xy, vec2(0.0))) || any(greaterThan(particle.xy, uWorld))) particle.z = particle.w;
  } else {
    vec2 candidate = dice.xy * uWorld;
    float patches = smoothstep(0.35, 0.65, fbm(candidate * vec2(1.2, 2.4) + vec2(uTime * 0.07, -uTime * 0.11)));
    float source = bilinear(uWater, candidate / uCell).a * mix(0.15, 1.0, patches);
    if (dice.z < source * SPAWN_CHANCE * uSpawnScale) {
      particle = vec4(candidate, 0.0, mix(3.0, 9.0, more.x));
    }
  }

  outParticle = particle;
}
