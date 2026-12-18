uniform float uDt;
uniform float uCell;
uniform int uFrame;

out vec4 outGround;

const float DRY_TIME = 60.0;
const float SLUMP_RATE = 0.07;
const float DIAGONAL = 1.41421356;
const float CREEP = 0.04;
const float PACKED_SLOPE = 5.0;
const float CAPILLARITY = 0.2;

float exchange(ivec2 p, vec4 ground, float depth, ivec2 offset) {
  ivec2 neighbor = p + offset;
  if (!inside(neighbor)) return 0.0;
  vec4 other = texelFetch(uGround, neighbor, 0);
  float otherDepth = texelFetch(uWater, neighbor, 0).r;
  float moisture = 0.5 * (ground.g + other.g);
  float submerged = step(0.01, max(depth, otherDepth));
  float distance = offset.x != 0 && offset.y != 0 ? DIAGONAL : 1.0;
  // Seeded by the pair's sum so both cells draw the same jitter and sand is conserved.
  float jitter = mix(0.75, 1.25, random3(uvec3(p + neighbor + 4096, uint(uFrame))).x);
  float packed = 0.5 * (ground.b + other.b);
  float talus = uCell * distance * jitter * max(mix(mix(0.6, 1.2, moisture), 0.4, submerged), PACKED_SLOPE * packed);
  float rise = other.r - ground.r;
  float avalanche = max(0.0, rise - talus) - max(0.0, -rise - talus);
  float creep = CREEP * rise * smoothstep(0.4 * talus, talus, abs(rise));
  return (avalanche + creep) / distance;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 ground = texelFetch(uGround, p, 0);
  float depth = texelFetch(uWater, p, 0).r;

  float moved = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      if (i != 0 || j != 0) moved += exchange(p, ground, depth, ivec2(i, j));
    }
  }
  ground.r += SLUMP_RATE * moved;
  float nearby = 0.25 * (fetch(uGround, p + ivec2(1, 0)).g + fetch(uGround, p + ivec2(-1, 0)).g
                       + fetch(uGround, p + ivec2(0, 1)).g + fetch(uGround, p + ivec2(0, -1)).g);
  float spread = mix(ground.g, nearby, CAPILLARITY);
  ground.g = depth > 0.004 ? 1.0 : max(0.0, spread - uDt / DRY_TIME);
  float speed = length(texelFetch(uWater, p, 0).gb);
  if (depth > 0.01) ground.b = max(0.0, ground.b - uDt * (0.004 + 0.03 * speed));

  outGround = ground;
}
