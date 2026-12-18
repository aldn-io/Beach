uniform float uDetailCell;

out vec4 outDetail;

void main() {
  vec2 world = gl_FragCoord.xy * uDetailCell;
  float ripple = sin(world.y * 8.0 + world.x * 1.3 + fbm(world * 0.5) * 9.0) * 0.5 + 0.5;
  outDetail = vec4(fbm(world * 0.22), ripple, fbm(world * 0.8), fbm(world * 0.56));
}
