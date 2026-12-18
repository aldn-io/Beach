const int MAX_STAMPS = 32;

uniform vec4 uStamps[MAX_STAMPS];
uniform int uStampCount;
uniform float uCell;

out vec4 outGround;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 ground = texelFetch(uGround, p, 0);
  vec2 position = (vec2(p) + 0.5) * uCell;
  for (int i = 0; i < MAX_STAMPS; i++) {
    if (i >= uStampCount) break;
    vec4 stamp = uStamps[i];
    float r = length(position - stamp.xy) / stamp.z;
    float core = exp(-r * r);
    // Zero-integral kernel: the sand removed from the core is piled on a ring around it.
    ground.r += stamp.w * (0.25 * exp(-0.25 * r * r) - core);
    ground.b *= 1.0 - smoothstep(0.1, 0.5, core);
    if (stamp.w > 0.0) ground.g = max(ground.g, 0.7 * smoothstep(0.2, 0.6, core));
  }
  outGround = ground;
}
