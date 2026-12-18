uniform float uCell;

out vec4 outShade;

float heightAt(vec2 world) {
  return bilinear(uGround, world / uCell).r;
}

float sunlight(vec2 world, float height) {
  vec2 toward = normalize(LIGHT.xy);
  float rise = LIGHT.z / length(LIGHT.xy);
  float lit = 1.0;
  for (int i = 1; i <= 28; i++) {
    float t = float(i) * 0.035;
    float clearance = height + t * rise - heightAt(world + toward * t);
    lit = min(lit, smoothstep(-0.01, 0.03, clearance) + 0.12 * t);
  }
  return clamp(lit, 0.0, 1.0);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 world = gl_FragCoord.xy * uCell;
  float height = texelFetch(uGround, p, 0).r;

  float dx = fetch(uGround, p + ivec2(1, 0)).r - fetch(uGround, p - ivec2(1, 0)).r;
  float dy = fetch(uGround, p + ivec2(0, 1)).r - fetch(uGround, p - ivec2(0, 1)).r;
  vec3 normal = normalize(vec3(-dx * RELIEF, -dy * RELIEF, 2.0 * uCell));

  float moisture = 0.25 * (fetch(uGround, p + ivec2(2, 2)).g + fetch(uGround, p + ivec2(-2, 2)).g
                         + fetch(uGround, p + ivec2(2, -2)).g + fetch(uGround, p + ivec2(-2, -2)).g);

  outShade = vec4(sunlight(world, height), shading(normal), moisture, 0.0);
}
